# Selorg HSD — R8 / ProGuard rules for release minify.
# Base file (Gradle): proguard-android-optimize.txt
#
# RN core is built from source (see settings.gradle), and its native libs look up
# Java classes by name from JNI_OnLoad (e.g. devsupport.CxxInspectorPackagerConnection).
# R8 cannot see those references, so React Native must be kept wholesale.

# ── Attributes (crash deobfuscation / reflection) ────────────────────────────
-keepattributes SourceFile,LineNumberTable,*Annotation*,Signature,InnerClasses,EnclosingMethod
-renamesourcefileattribute SourceFile

# ── React Native ─────────────────────────────────────────────────────────────
-keep class com.facebook.react.** { *; }
-keep class com.facebook.soloader.** { *; }
-keep class com.facebook.proguard.annotations.DoNotStrip
-keep @com.facebook.proguard.annotations.DoNotStrip class * { *; }
-keepclassmembers class * { @com.facebook.proguard.annotations.DoNotStrip *; }
-keep @com.facebook.jni.annotations.DoNotStrip class * { *; }
-keepclassmembers class * { @com.facebook.jni.annotations.DoNotStrip *; }

# App entry points and native modules (BatteryModule).
-keep class com.selorghsdscanner.** { *; }
-keep class * implements com.facebook.react.bridge.NativeModule { *; }
-keep class * extends com.facebook.react.bridge.BaseJavaModule { *; }
-keepclassmembers class * { @com.facebook.react.uimanager.annotations.ReactProp <methods>; }
-keepclassmembers class * { @com.facebook.react.uimanager.annotations.ReactPropGroup <methods>; }

# ── Hermes + JNI ─────────────────────────────────────────────────────────────
-keep class com.facebook.hermes.** { *; }
-keep class com.facebook.jni.** { *; }
-keepclasseswithmembernames class * { native <methods>; }

# ── Autolinked native modules ────────────────────────────────────────────────
-keep class com.swmansion.gesturehandler.** { *; }
-keep class com.swmansion.rnscreens.** { *; }
-keep class com.th3rdwave.safeareacontext.** { *; }
-keep class com.mrousavy.camera.** { *; }
-keep class com.reactnativecommunity.asyncstorage.** { *; }
-keep class com.oblador.keychain.** { *; }
-keep class com.reactnativekeychain.** { *; }
-keep class com.reactnativecommunity.geolocation.** { *; }
-keep class com.reactnativecommunity.netinfo.** { *; }

# ── Dontwarn (optional / annotation noise only) ──────────────────────────────
-dontwarn com.facebook.react.**
-dontwarn com.facebook.hermes.**
-dontwarn com.facebook.jni.**
-dontwarn javax.annotation.**
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn org.bouncycastle.**
-dontwarn org.conscrypt.**
-dontwarn org.openjsse.**
