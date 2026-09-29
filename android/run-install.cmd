cd /d c:\js\selorg-ai-v\Selorg-HSDApp-V2.0\android
call gradlew.bat app:installDebug -PreactNativeArchitectures=x86_64 -PreactNativeDevServerPort=8081 --no-daemon --rerun-tasks :react-native-vision-camera:compileDebugKotlin
echo EXIT:%ERRORLEVEL%> hsd-install.exit
