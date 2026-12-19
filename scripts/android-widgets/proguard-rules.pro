# Capacitor core, bridge & all plugins (keep intact even if R8 is enabled later)
-keep public class com.getcapacitor.** { *; }
-keep interface com.getcapacitor.** { *; }
-keep public class org.apache.cordova.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keep class * extends com.getcapacitor.Plugin {
    *;
}
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod public *;
    @android.webkit.JavascriptInterface public *;
}

# Luthfi Hijrah MainActivity, WidgetBridgePlugin & 4 Home Screen Widget receivers
-keep class com.luthfihijrah.app.MainActivity { *; }
-keep class com.luthfihijrah.app.widgets.** { *; }
-keep class * extends android.appwidget.AppWidgetProvider { *; }
-keep class * extends android.content.BroadcastReceiver { *; }

# Keep WebView & AndroidX WebKit bridge classes intact
-keep class androidx.webkit.** { *; }
-keep class androidx.core.splashscreen.** { *; }
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-dontwarn org.json.**
-dontwarn sun.misc.**
