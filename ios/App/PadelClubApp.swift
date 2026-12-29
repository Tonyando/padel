import SwiftUI
import UIKit
import WebKit

@main
struct PadelClubApp: App {
    @State private var share: BackupFile?

    var body: some Scene {
        WindowGroup {
            OfflineGameView { share = BackupFile(url: $0) }
                .background(Color(red: 0.965, green: 0.961, blue: 0.933).ignoresSafeArea())
                .preferredColorScheme(.light)
                .sheet(item: $share) { backup in
                    ShareSheet(url: backup.url)
                }
        }
    }
}

private struct BackupFile: Identifiable {
    let url: URL
    var id: URL { url }
}

private struct ShareSheet: UIViewControllerRepresentable {
    let url: URL

    func makeUIViewController(context: Context) -> UIActivityViewController {
        let controller = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        controller.completionWithItemsHandler = { _, _, _, _ in
            try? FileManager.default.removeItem(at: url.deletingLastPathComponent())
        }
        return controller
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}

private struct OfflineGameView: UIViewRepresentable {
    let onShare: (URL) -> Void

    func makeCoordinator() -> Coordinator {
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        return Coordinator(storage: PadelStorage(directory: support.appendingPathComponent("PadelClub")), onShare: onShare)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let coordinator = context.coordinator
        let initialScript: String
        do {
            let contents = try coordinator.storage.read()?.base64EncodedString() ?? ""
            initialScript = Coordinator.initialStateScript(contents)
        } catch {
            coordinator.canSave = false
            initialScript = "window.PadelNativeStorageUnavailable = true;"
        }
        let bridge = config.userContentController
        coordinator.clubScript = initialScript
        coordinator.refreshScripts(bridge)
        bridge.add(coordinator, name: "tap3d")
        bridge.add(coordinator, name: "matchSave")
        bridge.add(coordinator, name: "padelSave")
        bridge.add(coordinator, name: "padelExport")
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = coordinator
        view.isOpaque = false
        view.backgroundColor = UIColor(red: 0.965, green: 0.961, blue: 0.933, alpha: 1)
        coordinator.webView = view
        if let page = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Offline") {
            let resources = page.deletingLastPathComponent()
            coordinator.resources = resources
            view.loadFileURL(page, allowingReadAccessTo: resources)
        } else {
            view.loadHTMLString("<p>Не удалось загрузить приложение.</p>", baseURL: nil)
        }
        return view
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    static func dismantleUIView(_ webView: WKWebView, coordinator: Coordinator) {
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "tap3d")
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "matchSave")
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "padelSave")
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "padelExport")
    }

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        let storage: PadelStorage
        let onShare: (URL) -> Void
        var canSave = true
        var clubScript = ""
        private var matchURL: URL { storage.directory.appendingPathComponent("practice3d.json") }

        func refreshScripts(_ controller: WKUserContentController) {
            let encoded = (try? Data(contentsOf: matchURL).base64EncodedString()) ?? ""
            let source = clubScript + "\nwindow.b3Saved = '\(encoded)';"
            controller.removeAllUserScripts()
            controller.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        var resources: URL?
        weak var webView: WKWebView?

        init(storage: PadelStorage, onShare: @escaping (URL) -> Void) {
            self.storage = storage
            self.onShare = onShare
        }

        static func initialStateScript(_ encoded: String) -> String {
            "window.PadelNativeInitialState = '\(encoded)';"
        }

        private func isLocal(_ url: URL) -> Bool {
            guard url.isFileURL, let resources else { return false }
            return url.deletingLastPathComponent().resolvingSymlinksInPath().path == resources.resolvingSymlinksInPath().path
        }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame,
                  let url = message.frameInfo.request.url, isLocal(url) else { return }
            if url.lastPathComponent == "play.html" {
                if message.name == "tap3d" {
                    UIImpactFeedbackGenerator(style: .light).impactOccurred()
                    return
                }
                guard message.name == "matchSave", let json = message.body as? String,
                      json.utf8.count < 65536 else { return }
                do {
                    try FileManager.default.createDirectory(at: storage.directory, withIntermediateDirectories: true)
                    try Data(json.utf8).write(to: matchURL, options: .atomic)
                    refreshScripts(controller)
                } catch {
                    webView?.evaluateJavaScript("window.saveFailed3d()")
                }
                return
            }
            guard let json = message.body as? String else { return }
            switch message.name {
            case "padelSave":
                guard canSave else { showSaveResult(false); return }
                do {
                    try storage.save(json)
                    clubScript = Self.initialStateScript(Data(json.utf8).base64EncodedString())
                    refreshScripts(controller)
                    showSaveResult(true)
                } catch {
                    showSaveResult(false)
                }
            case "padelExport":
                do {
                    onShare(try storage.export(json))
                } catch {
                    webView?.evaluateJavaScript("window.padelExportFailed()")
                }
            default:
                return
            }
        }

        private func showSaveResult(_ success: Bool) {
            webView?.evaluateJavaScript("window.padelStorageResult(\(success))")
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigation: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigation.request.url else { decisionHandler(.cancel); return }
            if isLocal(url) {
                decisionHandler(.allow)
            } else {
                if navigation.navigationType == .linkActivated, url.scheme == "https", url.host == "www.padelfip.com" {
                    UIApplication.shared.open(url)
                }
                decisionHandler(.cancel)
            }
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
        }
    }
}
