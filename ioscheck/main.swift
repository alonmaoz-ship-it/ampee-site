import UIKit
import WebKit
// Test only: an in-app browser (WKWebView) on the live home page; taps each video tile and reports what happens.
class AppDelegate: UIResponder, UIApplicationDelegate, WKNavigationDelegate {
  var window: UIWindow?; var web: WKWebView!
  func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    let cfg = WKWebViewConfiguration()
    if ProcessInfo.processInfo.arguments.contains("inline") { cfg.allowsInlineMediaPlayback = true }
    window = UIWindow(frame: UIScreen.main.bounds)
    web = WKWebView(frame: window!.bounds, configuration: cfg); web.navigationDelegate = self
    let vc = UIViewController(); vc.view = web; window!.rootViewController = vc; window!.makeKeyAndVisible()
    web.load(URLRequest(url: URL(string: "https://ampee.io/?ioscheck=1#videos")!))
    return true
  }
  func js(_ s: String, _ tag: String) { web.evaluateJavaScript(s) { r, e in NSLog("WV %@ %@", tag, "\(r ?? e?.localizedDescription ?? "")") } }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 5) { self.js("navigator.userAgent", "ua"); self.js("var a=[].slice.call(document.querySelectorAll('.ampee-videos .av-play'));a.forEach(function(x){x.click()});'tiles '+a.length", "click") }
    for t in [15.0, 30.0] {
      DispatchQueue.main.asyncAfter(deadline: .now() + t) { self.js("[].slice.call(document.querySelectorAll('video')).map(function(v){return v.currentSrc.split('/videos/')[1]+' ready='+v.readyState+' net='+v.networkState+' err='+(v.error?v.error.code+':'+v.error.message:'none')+' w='+v.videoWidth+' t='+v.currentTime.toFixed(1)}).join(' | ')", "state") }
    }
  }
}
UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, NSStringFromClass(AppDelegate.self))
