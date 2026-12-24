/**
 * Lightweight zero-dependency MQTT 3.1.1 over WebSocket (WSS) client.
 * Works directly on HTTPS GitHub Pages across mobile carriers (4G/5G CGNAT) & Wi-Fi.
 */

export interface MqttWill {
  topic: string;
  payload: string;
}

export interface MqttClientOptions {
  brokers: string[];
  clientId: string;
  keepAliveSec?: number;
  will?: MqttWill;
  onConnect?: (brokerUrl: string) => void;
  onDisconnect?: () => void;
  onMessage?: (topic: string, payload: string) => void;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encodeUtf8(str: string): Uint8Array {
  const bytes = encoder.encode(str);
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function encodeRemainingLength(len: number): number[] {
  const out: number[] = [];
  let x = len;
  do {
    let encodedByte = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encodedByte |= 128;
    out.push(encodedByte);
  } while (x > 0);
  return out;
}

function concatBytes(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export class MqttWsClient {
  private opts: MqttClientOptions;
  private ws: WebSocket | null = null;
  private brokerIndex = 0;
  private connected = false;
  private manualClose = false;
  private packetId = 1;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connectTimeout: ReturnType<typeof setTimeout> | null = null;
  private subscriptions = new Set<string>();
  private rxBuffer: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(0));
  private retryDelayMs = 1200;

  constructor(opts: MqttClientOptions) {
    this.opts = opts;
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public connect(): void {
    this.manualClose = false;
    this.openSocket();
  }

  public setWill(will: MqttWill): void {
    this.opts.will = will;
  }

  public disconnect(): void {
    this.manualClose = true;
    this.clearTimers();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(new Uint8Array([0xe0, 0x00])); // DISCONNECT
      } catch {
        // ignore
      }
      this.ws.close();
    }
    this.ws = null;
    this.connected = false;
  }

  public subscribe(topic: string): void {
    this.subscriptions.add(topic);
    if (this.connected) {
      this.sendSubscribe(topic);
    }
  }

  public unsubscribe(topic: string): void {
    this.subscriptions.delete(topic);
    if (this.connected) {
      this.sendUnsubscribe(topic);
    }
  }

  public publish(topic: string, payload: string, retain = false): boolean {
    if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    const topicBytes = encodeUtf8(topic);
    const payloadBytes = encoder.encode(payload);
    const bodyLen = topicBytes.length + payloadBytes.length;
    const header = new Uint8Array([retain ? 0x31 : 0x30, ...encodeRemainingLength(bodyLen)]);
    const packet = concatBytes([header, topicBytes, payloadBytes]);
    try {
      this.ws.send(packet);
      return true;
    } catch {
      return false;
    }
  }

  private openSocket(): void {
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    const brokerUrl = this.opts.brokers[this.brokerIndex % this.opts.brokers.length];
    this.rxBuffer = new Uint8Array(0);

    try {
      const ws = new WebSocket(brokerUrl, ['mqtt']);
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      this.connectTimeout = setTimeout(() => {
        if (!this.connected) {
          this.brokerIndex++;
          try {
            ws.close();
          } catch {
            // ignore
          }
        }
      }, 6500);

      ws.onopen = () => {
        this.sendConnectPacket();
      };

      ws.onmessage = (ev) => {
        if (ev.data instanceof ArrayBuffer) {
          this.handleIncomingBytes(new Uint8Array(ev.data), brokerUrl);
        }
      };

      ws.onerror = () => {
        // onclose will trigger failover/reconnect
      };

      ws.onclose = () => {
        const wasConnected = this.connected;
        this.connected = false;
        this.clearTimers();
        if (wasConnected) {
          this.opts.onDisconnect?.();
        }
        if (!this.manualClose) {
          this.brokerIndex++;
          this.scheduleReconnect();
        }
      };
    } catch {
      this.brokerIndex++;
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || this.manualClose) return;
    const delay = this.retryDelayMs;
    this.retryDelayMs = Math.min(8000, Math.round(this.retryDelayMs * 1.35));
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manualClose) this.openSocket();
    }, delay);
  }

  private clearTimers(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.connectTimeout) {
      clearTimeout(this.connectTimeout);
      this.connectTimeout = null;
    }
  }

  private nextPacketId(): number {
    this.packetId = (this.packetId % 65535) + 1;
    return this.packetId;
  }

  private sendConnectPacket(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const keepAlive = this.opts.keepAliveSec ?? 30;
    const protoName = encodeUtf8('MQTT');
    const protoLevel = new Uint8Array([0x04]); // MQTT 3.1.1

    let connectFlags = 0x02; // Clean Session
    const payloadParts: Uint8Array[] = [encodeUtf8(this.opts.clientId)];

    if (this.opts.will) {
      connectFlags |= 0x04; // Will Flag (QoS 0, retain 0)
      payloadParts.push(encodeUtf8(this.opts.will.topic));
      payloadParts.push(encodeUtf8(this.opts.will.payload));
    }

    const varHeader = concatBytes([
      protoName,
      protoLevel,
      new Uint8Array([connectFlags, (keepAlive >> 8) & 0xff, keepAlive & 0xff])
    ]);
    const payload = concatBytes(payloadParts);
    const fixedHeader = new Uint8Array([
      0x10,
      ...encodeRemainingLength(varHeader.length + payload.length)
    ]);

    this.ws.send(concatBytes([fixedHeader, varHeader, payload]));
  }

  private sendSubscribe(topic: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const pid = this.nextPacketId();
    const topicBytes = encodeUtf8(topic);
    const body = concatBytes([
      new Uint8Array([(pid >> 8) & 0xff, pid & 0xff]),
      topicBytes,
      new Uint8Array([0x00]) // QoS 0
    ]);
    const header = new Uint8Array([0x82, ...encodeRemainingLength(body.length)]);
    this.ws.send(concatBytes([header, body]));
  }

  private sendUnsubscribe(topic: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const pid = this.nextPacketId();
    const topicBytes = encodeUtf8(topic);
    const body = concatBytes([new Uint8Array([(pid >> 8) & 0xff, pid & 0xff]), topicBytes]);
    const header = new Uint8Array([0xa2, ...encodeRemainingLength(body.length)]);
    this.ws.send(concatBytes([header, body]));
  }

  private handleIncomingBytes(chunk: Uint8Array, brokerUrl: string): void {
    this.rxBuffer = concatBytes([this.rxBuffer, chunk]);

    while (this.rxBuffer.length >= 2) {
      const firstByte = this.rxBuffer[0];
      const packetType = firstByte >> 4;

      // Decode MQTT variable-length remaining length
      let multiplier = 1;
      let remLen = 0;
      let pos = 1;
      let completeLen = false;
      while (pos < this.rxBuffer.length) {
        const b = this.rxBuffer[pos++];
        remLen += (b & 127) * multiplier;
        if ((b & 128) === 0) {
          completeLen = true;
          break;
        }
        multiplier *= 128;
        if (multiplier > 128 * 128 * 128) {
          this.rxBuffer = new Uint8Array(0);
          return;
        }
      }

      if (!completeLen || this.rxBuffer.length < pos + remLen) {
        return; // wait for remaining bytes
      }

      const body = this.rxBuffer.slice(pos, pos + remLen);
      this.rxBuffer = this.rxBuffer.slice(pos + remLen);

      if (packetType === 2) {
        // CONNACK
        if (body.length >= 2 && body[1] === 0) {
          if (this.connectTimeout) {
            clearTimeout(this.connectTimeout);
            this.connectTimeout = null;
          }
          this.connected = true;
          this.retryDelayMs = 1200;

          // Re-subscribe all topics
          for (const t of this.subscriptions) {
            this.sendSubscribe(t);
          }

          // Start keepalive ping
          const pingMs = Math.max(10000, ((this.opts.keepAliveSec ?? 30) - 8) * 1000);
          this.pingTimer = setInterval(() => {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
              try {
                this.ws.send(new Uint8Array([0xc0, 0x00])); // PINGREQ
              } catch {
                // ignore
              }
            }
          }, pingMs);

          this.opts.onConnect?.(brokerUrl);
        } else {
          this.ws?.close();
        }
      } else if (packetType === 3) {
        // PUBLISH
        const qos = (firstByte >> 1) & 0x03;
        if (body.length >= 2) {
          const topicLen = (body[0] << 8) | body[1];
          let offset = 2 + topicLen;
          if (offset <= body.length) {
            const topic = decoder.decode(body.slice(2, offset));
            if (qos > 0) {
              // Skip 2-byte Packet Identifier for QoS 1/2
              const pidHi = body[offset];
              const pidLo = body[offset + 1];
              offset += 2;
              if (qos === 1 && this.ws && this.ws.readyState === WebSocket.OPEN) {
                this.ws.send(new Uint8Array([0x40, 0x02, pidHi, pidLo])); // PUBACK
              }
            }
            const payload = decoder.decode(body.slice(offset));
            this.opts.onMessage?.(topic, payload);
          }
        }
      }
      // SUBACK (9), UNSUBACK (11), PINGRESP (13) are safely ignored
    }
  }
}
