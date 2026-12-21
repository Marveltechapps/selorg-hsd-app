#import "AppDelegate.h"

#import <React/RCTBundleURLProvider.h>

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions
{
  // Sodakku configurations set RNMainComponent in Sodakku/Info-Sodakku.plist.
  // Selorg's Info.plist has none, so Selorg keeps "SelorgHSDScanner".
  NSString *brandComponent = [[NSBundle mainBundle] objectForInfoDictionaryKey:@"RNMainComponent"];
  self.moduleName = brandComponent.length > 0 ? brandComponent : @"SelorgHSDScanner";
  // You can add your custom initial props in the dictionary below.
  // They will be passed down to the ViewController used by React Native.
  self.initialProps = @{};

  return [super application:application didFinishLaunchingWithOptions:launchOptions];
}

- (NSURL *)sourceURLForBridge:(RCTBridge *)bridge
{
  return [self bundleURL];
}

- (NSURL *)bundleURL
{
#if DEBUG
  // Rider :8081, customer :8082, picker :8083. HSD loads its own Metro on :8084.
  RCTBundleURLProvider *settings = [RCTBundleURLProvider sharedSettings];
  NSString *stored = settings.jsLocation ?: @"";
  NSString *host = @"localhost";
  if (stored.length > 0) {
    host = [[stored componentsSeparatedByString:@":"] firstObject];
  } else {
    NSString *ipPath = [[NSBundle mainBundle] pathForResource:@"ip" ofType:@"txt"];
    NSString *ip = ipPath ? [[NSString stringWithContentsOfFile:ipPath encoding:NSUTF8StringEncoding error:nil]
                             stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]]
                          : nil;
    if (ip.length > 0) {
      host = ip;
    }
  }
  return [RCTBundleURLProvider jsBundleURLForBundleRoot:@"index"
                                           packagerHost:[NSString stringWithFormat:@"%@:8084", host]
                                              enableDev:YES
                                     enableMinification:NO
                                        inlineSourceMap:NO];
#else
  return [[NSBundle mainBundle] URLForResource:@"main" withExtension:@"jsbundle"];
#endif
}

@end
