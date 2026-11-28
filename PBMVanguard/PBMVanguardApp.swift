import SwiftUI
import WebKit
import Security

@main
struct PBMVanguardApp: App {
    var body: some Scene {
        WindowGroup {
            WebContainer().ignoresSafeArea()
        }
    }
}

struct WebContainer: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        let controller = WKUserContentController()
        let deviceID = DeviceIdentity.shared.identifier

        let idData = try! JSONSerialization.data(withJSONObject: [deviceID])
        let jsID = String(data: idData, encoding: .utf8)!.dropFirst().dropLast()
        let bridge = """
        (function () {
          window.PBAndroid = window.PBAndroid || {};
          window.PBAndroid.getHwid = function () { return \(jsID); };
        })();
        """
        controller.addUserScript(WKUserScript(
            source: bridge,
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        ))

        if let logicURL = Bundle.main.url(forResource: "logic", withExtension: "js"),
           let logic = try? String(contentsOf: logicURL, encoding: .utf8) {
            controller.addUserScript(WKUserScript(
                source: logic,
                injectionTime: .atDocumentStart,
                forMainFrameOnly: true
            ))
        }

        let configuration = WKWebViewConfiguration()
        configuration.userContentController = controller
        configuration.websiteDataStore = .default()

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.contentInsetAdjustmentBehavior = .never

        if let cookie = HTTPCookie(properties: [
            .domain: "pbmobile.app",
            .path: "/",
            .name: "pbapp",
            .value: "1",
            .secure: "TRUE",
            .expires: Date(timeIntervalSinceNow: 60 * 60 * 24 * 365)
        ]) {
            configuration.websiteDataStore.httpCookieStore.setCookie(cookie) {
                guard let url = URL(string: "https://pbmobile.app/") else { return }
                webView.load(URLRequest(url: url))
            }
        } else if let url = URL(string: "https://pbmobile.app/") {
            webView.load(URLRequest(url: url))
        }

        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

final class DeviceIdentity {
    static let shared = DeviceIdentity()
    let identifier: String

    private init() {
        let service = Bundle.main.bundleIdentifier ?? "com.example.PBMVanguard"
        let account = "pbm-vanguard-device-id"

        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]

        var result: CFTypeRef?
        if SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
           let data = result as? Data,
           let stored = String(data: data, encoding: .utf8) {
            identifier = stored
            return
        }

        let created = "IOS_" + UUID().uuidString.replacingOccurrences(of: "-", with: "")
        let data = created.data(using: .utf8)!
        let add: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        ]
        SecItemAdd(add as CFDictionary, nil)
        identifier = created
    }
}
