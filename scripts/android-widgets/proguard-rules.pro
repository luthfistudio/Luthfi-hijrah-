# Capacitor core & plugins
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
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
-keepattributes *Annotation*,Signature,SourceFile,LineNumberTable
-dontwarn org.json.**
