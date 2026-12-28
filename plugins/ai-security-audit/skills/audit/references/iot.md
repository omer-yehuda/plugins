# IoT and connected products

Assume an attacker buys one unit, opens it and reads all of it. The key question: **what does one opened device give them on every other device?** The right answer is "nothing".

## 1. Map five paths
Device to cloud, app to cloud, app to device (local), device to device or gateway, factory and service to device. For each path record protocol, identity of both ends, encryption, authorisation, replay protection and offline behaviour. Add the physical path: ports, buttons, removable memory.

## 2. Device identity and provisioning (IOT-01, 04, 11)
- One random key pair or secret per device, ideally generated inside the chip or secure element so the private key never leaves. MAC, serial number or a hash of them is not a secret.
- Factory: who injects identity, where records are held, what happens to rejected units, how overproduction or cloning is detected.
- Claiming: owner proves possession (code on device, button press, short window). A guessable serial number must not allow claiming.
- Transfer and reset: old owner's tokens, app access, cloud binding, Wi-Fi details and local pairing are erased. Revoking one device must not affect others.

## 3. Boot, firmware and OTA (IOT-02, 03)
Four separate properties; do not accept one in place of another:

| Property | Proves |
|---|---|
| TLS download | Server and transport |
| Hash or checksum | No accidental corruption |
| Signature by an offline key | Publisher approved it |
| Anti-rollback counter | It is not an old vulnerable version |

Also verify model and hardware revision, power-loss safety, A/B slots with health check before commit, staged rollout, stop button and recovery when the server is gone. The OTA backend is a fleet-wide administrator: strong MFA, two-person release, audit log.

**ESP32:** Secure Boot v2 plus Flash Encryption in *release* mode, NVS encryption, UART download mode restricted, JTAG disabled, app anti-rollback. Read eFuses on a production unit. Development mode is not protection. **STM32:** readout protection level, TrustZone or secure boot, MCUboot. **nRF/Zephyr:** MCUboot with own signing key, not the sample key; APPROTECT. **Linux devices:** verified boot chain, signed images, read-only root, no default SSH, Yocto debug features removed. Raspberry Pi: secure boot depends on model, and an SD card can be copied.

Fuse operations are irreversible and can brick units. Advise testing on sacrificial hardware first; never run them as part of an audit.

## 4. Transport and broker (IOT-06, 07)
- TLS with real certificate and hostname validation. Device needs reasonable time for validity checks: plan first boot without a clock. Plan CA rotation before the root expires.
- Mutual TLS or per-device tokens. MQTT over 8883; 1883 only inside an isolated test network.
- Mosquitto: `allow_anonymous false`, ACL per identity, client id bound to certificate or user, no public `$SYS`, retained-message review.
- AWS IoT: policy uses `${iot:Connection.Thing.ThingName}` for connect, publish, subscribe and receive; no `iot:*` on `*`.
- Test with two devices: A must not publish to B's command topic, read B's telemetry or connect with B's client id.
- App commands go through ownership checks in the cloud. A valid login is not permission for every device id.

## 5. Radio and local access (IOT-08, 09)
- BLE: "Just Works" gives no protection against an active attacker in the middle. Use LE Secure Connections with numeric comparison or out-of-band data where hardware permits, and authenticate at the application layer too. GATT writes require encryption and authorisation. Do not trust the device name or address.
- Wi-Fi setup: temporary network with unique password, window closes, credentials not printed to serial. ESP-NOW, LoRa and 433 MHz: per-device keys, frame counter persisted across reboot, reject replays. Fixed-code 433 MHz offers no security.
- LoRaWAN: OTAA with unique AppKey; join nonces persistent. Zigbee: install codes. Matter: device attestation.
- Local web UI: unique password, CSRF and Host checks, HTTPS where practical.
- Commands: authenticated message containing device id, command, counter or nonce, expiry; range check; idempotent handling.

## 6. Physical surface (IOT-04, 05)
On an owned test unit: labelled debug pads, serial output during boot, shell without login, readable external flash, test points, USB modes. Record what a competent technician gets in one hour. Rate by result: local control of one own unit is far less severe than a fleet key.

## 7. Embedded code
Bounds on every packet, length fields validated before copy, integer overflow, format strings, stack size, watchdog that does not hide crashes. RNG: confirm hardware entropy is active at the time keys are made; on ESP32 the hardware RNG needs RF or another entropy source enabled. Nonce counters survive reboot. Release builds drop debug commands and verbose logs.

## 8. Safety (IOT-10)
When software moves, heats, locks, doses or powers something: hardware limits independent of firmware, defined safe state for each output on reset, crash and lost network, limits enforced on the device and not only by the cloud, manual override, sensor plausibility. Mass commands need limits: one mistaken or malicious broadcast must not switch the entire fleet together. Never actuate real equipment during an audit without someone present and an explicit yes.

## 9. Lifetime (IOT-11, 12)
Published support period, update capacity for its whole length, vulnerability contact, SBOM including RTOS, SDK, bootloader and radio stack, plan for shutting down the cloud, data deletion on disposal. See `compliance.md` for EU reporting.

## 10. Highest-value tests on owned units
1. Extract nothing secret from the public firmware file.
2. A modified firmware image is refused, and an older signed image is refused.
3. Device A cannot act as device B.
4. A replayed command has no effect.
5. A connection to a server with a wrong certificate fails.
6. After factory reset the former owner cannot see or control it.
7. Loss of network leaves outputs in the safe state.
