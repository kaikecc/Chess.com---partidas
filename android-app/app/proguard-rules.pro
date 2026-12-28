# Mantém interfaces JavaScript se necessário
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
