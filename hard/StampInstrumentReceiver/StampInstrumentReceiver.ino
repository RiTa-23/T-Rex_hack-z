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
}

void loop() {
    if (!receiverReady) {
        delay(1000);
        return;
    }

    char key;
    if (xQueueReceive(receiveQueue, &key, portMAX_DELAY) == pdTRUE) {
        keyboard.press(key);
        delay(keyHoldMs);
        keyboard.release(key);
    }
}
