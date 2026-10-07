package com.selorghsdscanner

import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class BatteryModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "HsdBattery"

  @ReactMethod
  fun getLevel(promise: Promise) {
    try {
      val status: Intent? = reactApplicationContext.registerReceiver(
          null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
      val level = status?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
      val scale = status?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
      if (level < 0 || scale <= 0) {
        promise.resolve(null)
        return
      }
      promise.resolve(level * 100.0 / scale)
    } catch (e: Exception) {
      promise.reject("BATTERY_UNAVAILABLE", e)
    }
  }
}
