import UIKit
import WebKit
// Test only: an in-app browser on the locally served pages; plays a video, then makes the player fail and reports where the page goes.
class AppDelegate: UIResponder, UIApplicationDelegate, WKNavigationDelegate {
  var window: UIWindow?; var web: WKWebView!; var started = false
  let watch = ProcessInfo.processInfo.arguments.contains("watch")
  func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    let cfg = WKWebViewConfiguration()
    if ProcessInfo.processInfo.arguments.contains("inline") || watch { cfg.allowsInlineMediaPlayback = true }
    window = UIWindow(frame: UIScreen.main.bounds)
    web = WKWebView(frame: window!.bounds, configuration: cfg); web.navigationDelegate = self
    let vc = UIViewController(); vc.view = web; window!.rootViewController = vc; window!.makeKeyAndVisible()
    web.load(URLRequest(url: URL(string: watch ? "http://127.0.0.1:8000/videos/ampee-app-tour/" : "http://127.0.0.1:8000/index.html#videos")!))
    return true
  }
  func js(_ s: String, _ tag: String) { web.evaluateJavaScript(s) { r, e in NSLog("WV %@ %@", tag, "\(r ?? e?.localizedDescription ?? "")") } }
  func later(_ t: Double, _ f: @escaping () -> Void) { DispatchQueue.main.asyncAfter(deadline: .now() + t, execute: f) }
  let state = "[].slice.call(document.querySelectorAll('video')).map(function(v){return (v.currentSrc.split('/videos/')[1]||v.currentSrc)+' ready='+v.readyState+' err='+(v.error?v.error.code:'none')+' t='+v.currentTime.toFixed(1)}).join(' | ')"
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    NSLog("WV loaded %@", w.url?.absoluteString ?? "")
    if started { return }; started = true
    later(5) { self.js("var pl=document.querySelector('.player video');if(pl)pl.play();var a=[].slice.call(document.querySelectorAll('.ampee-videos .av-play'));a.forEach(function(x){x.click()});'tiles '+a.length", "click") }
    later(18) { self.js(self.state, "state") }
    later(20) { self.js("var v=document.querySelector('video');var s=v.querySelector('source');if(s){s.src='nope.mp4'}else{v.src='nope.mp4'};v.load();'broke one'", "break") }
    later(30) { NSLog("WV now at %@", self.web.url?.absoluteString ?? ""); self.js(self.watch ? "document.querySelector('.player').innerHTML" : self.state, "after") }
  }
}
UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, NSStringFromClass(AppDelegate.self))
