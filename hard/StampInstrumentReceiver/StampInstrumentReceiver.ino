#include <Arduino.h>
#include <WiFi.h>
#include <esp_arduino_version.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include <freertos/FreeRTOS.h>
#include <freertos/queue.h>

#if !defined(ARDUINO_USB_MODE) || ARDUINO_USB_MODE != 0
#error Select "USB-OTG (TinyUSB)" in the Arduino IDE USB Mode menu.
#endif

#include "USB.h"
#include "USBHIDKeyboard.h"

constexpr uint8_t wifiChannel = 1;
constexpr uint8_t drumId = 1;
constexpr uint8_t gpioEventId = 2;
constexpr uint8_t triangleId = 3;
constexpr uint8_t ringBellId = 4;
constexpr char drumKey = 'a';
constexpr char gpioKey = 'd';
constexpr char triangleKey = 'f';
constexpr char ringBellKey = 's';
constexpr unsigned long keyHoldMs = 20;

USBHIDKeyboard keyboard;
constexpr uint8_t judgeReportId = 0x10;
constexpr uint8_t broadcastMac[] = {255, 255, 255, 255, 255, 255};
QueueHandle_t gradeQueue = nullptr;

// キーボードと別のコレクションで、WebHID から判定を1バイト受け取る。
constexpr uint8_t judgeDescriptor[] = {
    0x06, 0x00, 0xFF, 0x09, 0x01, 0xA1, 0x01, // ベンダー固有、用途1
    0x85, judgeReportId, 0x09, 0x01,
    0x15, 0x00, 0x26, 0xFF, 0x00, // 値の範囲 0〜255
    0x75, 0x08, 0x95, 0x01, 0x91, 0x02, 0xC0
};

class JudgeHid : public USBHIDDevice {
public:
    // USB CDC On Boot が有効だと setup() より先に USB が起動する。
    // キーボードと同様にグローバルオブジェクトの構築時に登録する。
    JudgeHid() {
        USBHID::addDevice(this, sizeof(judgeDescriptor));
    }

    uint16_t _onGetDescriptor(uint8_t* buffer) override {
        memcpy(buffer, judgeDescriptor, sizeof(judgeDescriptor));
        return sizeof(judgeDescriptor);
    }

    void _onOutput(uint8_t id, const uint8_t* data, uint16_t len) override {
        if (gradeQueue && id == judgeReportId && len == 1) {
            // 従来のトライアングルは上位4ビットが0。ほかは楽器IDを入れる。
            const uint8_t part = data[0] >> 4;
            const uint8_t grade = data[0] & 0x0F;
            if ((part == 0 || part == drumId || part == gpioEventId || part == ringBellId) &&
                grade >= 1 && grade <= 3) {
                xQueueSend(gradeQueue, data, 0);
            }
        }
    }

    // 制御転送で届く場合にも同じ判定を扱う。
    void _onSetFeature(uint8_t id, const uint8_t* data, uint16_t len) override {
        _onOutput(id, data, len);
    }
} judgeHid;
QueueHandle_t receiveQueue = nullptr;
bool receiverReady = false;

#if ESP_ARDUINO_VERSION_MAJOR >= 3
using SenderInfo = esp_now_recv_info_t;
#else
using SenderInfo = uint8_t;
#endif

void onReceive(const SenderInfo*, const uint8_t* data, int length);

void onReceive(const SenderInfo*, const uint8_t* data, int length) {
    if (length != 1) {
        return;
    }

    char key;
    switch (data[0]) {
        case drumId:      key = drumKey; break;
        case gpioEventId: key = gpioKey; break;
        case triangleId: key = triangleKey; break;
        case ringBellId: key = ringBellKey; break;
        default: return;
    }

    // 受信処理を待たせず、入力するキーを loop() に渡す
    xQueueSend(receiveQueue, &key, 0);
}

void setup() {
    gradeQueue = xQueueCreate(8, sizeof(uint8_t));
    keyboard.begin();
    if (!USB.begin()) {
        return;
    }

    receiveQueue = xQueueCreate(8, sizeof(char));
    receiverReady =
        receiveQueue != nullptr &&
        WiFi.mode(WIFI_STA) &&
        esp_wifi_set_channel(wifiChannel, WIFI_SECOND_CHAN_NONE) == ESP_OK &&
        esp_now_init() == ESP_OK &&
        esp_now_register_recv_cb(onReceive) == ESP_OK;
    if (receiverReady) {
        esp_now_peer_info_t peer{};
        memcpy(peer.peer_addr, broadcastMac, sizeof(broadcastMac));
        peer.channel = wifiChannel;
        peer.ifidx = WIFI_IF_STA;
        if (esp_now_add_peer(&peer) != ESP_OK) {
            Serial.println("ESP-NOW feedback unavailable");
        }
    }
}

void loop() {
    if (!receiverReady) {
        delay(1000);
        return;
    }

    char key;
    if (xQueueReceive(receiveQueue, &key, pdMS_TO_TICKS(2)) == pdTRUE) {
        keyboard.press(key);
        delay(keyHoldMs);
        keyboard.release(key);
    }
    uint8_t report;
    while (gradeQueue && xQueueReceive(gradeQueue, &report, 0) == pdTRUE) {
        // 打撃の1バイトと区別するため、楽器IDと判定の2バイトを返す。
        const uint8_t part = report >> 4;
        const uint8_t feedback[] = {part == 0 ? triangleId : part, static_cast<uint8_t>(report & 0x0F)};
        esp_now_send(broadcastMac, feedback, sizeof(feedback));
    }
}
