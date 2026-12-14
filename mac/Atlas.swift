// Atlas.app: una ventana propia con Atlas dentro (WKWebView), con su icono en el Dock.
// Al abrirla busca actualizaciones (mac/abrir.sh --comprobar) y, si las hay, pregunta: si se acepta, lanza
// mac/actualizar_app.sh y se cierra; ese script actualiza y la vuelve a abrir con --actualizado. Si no,
// ejecuta mac/abrir.sh --ventana (arranca Docker y Atlas si hace falta) y carga la URL que devuelve.
// El botón "Actualizar" de la web hace la misma comprobación en cualquier momento (mensaje "actualizar" al
// manejador window.webkit.messageHandlers.atlas). Pulsar el icono del Dock con la app abierta solo trae al frente la ventana que ya hay.
// Recordatorios: cada 30 s pregunta al back cuáles tocan (POST /api/reminders/notify) y los enseña como
// notificaciones de macOS, también con la ventana cerrada (⌘W solo la oculta). Pulsar una trae la ventana y
// le pasa a la web el id (evento atlas-recordatorio). La web sabe que avisa la app por window.atlasNotifica.
// Lo compila mac/crear_app.sh; la ruta de abrir.sh va en el Info.plist (clave AtlasAbrir).
import Cocoa
import UserNotifications
import WebKit

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate,
  WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler,
  UNUserNotificationCenterDelegate
{
  private var window: NSWindow!
  private var webView: WKWebView!
  private var baseURL: URL?
  private var script = ""
  private var titleObservation: NSKeyValueObservation?
  private let zoomKey = "zoom"
  private var checking = false
  private var reminderTimer: Timer?
  /** Sin App Nap: si no, macOS retrasa el temporizador de los recordatorios con la ventana oculta */
  private var reminderActivity: NSObjectProtocol?

  func applicationDidFinishLaunching(_ notification: Notification) {
    buildMenu()
    buildWindow()
    start()
  }

  /// Clic en el Dock con la app ya abierta: mostrar la ventana existente, nunca otra nueva
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
    if window.isMiniaturized { window.deminiaturize(nil) }
    window.makeKeyAndOrderFront(nil)
    return true
  }

  // Cerrar la ventana (⌘W) solo la oculta: al volver desde el Dock sigue donde estaba
  func windowShouldClose(_ sender: NSWindow) -> Bool {
    sender.orderOut(nil)
    return false
  }

  // MARK: - Arranque

  private func start() {
    guard let script = Bundle.main.object(forInfoDictionaryKey: "AtlasAbrir") as? String else {
      webView.loadHTMLString(Self.loadingPage("Arrancando Atlas…"), baseURL: nil)
      fail("Falta la ruta de abrir.sh en la app. Vuelve a crearla con ./mac/crear_app.sh.")
      return
    }
    self.script = script

    // La ha vuelto a abrir actualizar_app.sh: avisar y arrancar sin volver a comprobar
    let args = CommandLine.arguments
    if let i = args.firstIndex(of: "--actualizado") {
      launch()
      showUpdated(i + 1 < args.count ? args[i + 1] : "")
      return
    }

    webView.loadHTMLString(Self.loadingPage("Buscando actualizaciones…"), baseURL: nil)
    run(["--comprobar"]) { _, text in
      if let text, !text.isEmpty { self.askUpdate(text) } else { self.launch() }
    }
  }

  /// Botón "Actualizar" de la web: la misma comprobación que al abrir, sin salir de lo que se está viendo
  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
    guard message.body as? String == "actualizar", !checking, !script.isEmpty else { return }
    checking = true
    let progress = showProgress("Buscando actualizaciones…")
    run(["--comprobar"]) { _, text in
      self.checking = false
      self.window.endSheet(progress)
      if let text, !text.isEmpty {
        self.askUpdate(text, onCancel: {})
      } else {
        let alert = NSAlert()
        alert.messageText = "No hay actualizaciones"
        alert.informativeText = "Ya tienes la última versión de Atlas."
        alert.beginSheetModal(for: self.window)
      }
    }
  }

  /// Arranca Docker y Atlas (abrir.sh --ventana) y carga la URL que devuelve
  private func launch() {
    webView.loadHTMLString(Self.loadingPage("Arrancando Atlas…"), baseURL: nil)
    run(["--ventana"]) { status, text in
      // Si falla, abrir.sh ya ha avisado con su propio diálogo
      guard status == 0, let text, let url = URL(string: text) else {
        NSApp.terminate(nil)
        return
      }
      self.baseURL = url
      self.webView.load(URLRequest(url: url))
      self.startReminders()
    }
  }

  /// Ejecuta abrir.sh con esos argumentos y devuelve su código de salida y lo que escribe
  private func run(_ arguments: [String], then done: @escaping @MainActor (Int32, String?) -> Void) {
    let process = Process()
    process.executableURL = URL(fileURLWithPath: "/bin/bash")
    process.arguments = [script] + arguments
    let output = Pipe()
    process.standardOutput = output
    process.terminationHandler = { p in
      let data = output.fileHandleForReading.readDataToEndOfFile()
      let text = String(data: data, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines)
      let status = p.terminationStatus
      Task { @MainActor in done(status, text) }
    }
    do {
      try process.run()
    } catch {
      fail("No he podido ejecutar \(script): \(error.localizedDescription)")
    }
  }

  // MARK: - Recordatorios

  private struct DueReminder: Decodable {
    let id: Int
    let text: String
    let linkLabel: String?
  }

  private func startReminders() {
    guard reminderTimer == nil else { return }
    let center = UNUserNotificationCenter.current()
    center.delegate = self
    center.requestAuthorization(options: [.alert, .sound]) { _, _ in }
    reminderActivity = ProcessInfo.processInfo.beginActivity(
      options: .userInitiatedAllowingIdleSystemSleep, reason: "Avisar de los recordatorios")
    checkReminders()
    reminderTimer = Timer.scheduledTimer(withTimeInterval: 30, repeats: true) { _ in
      Task { @MainActor in self.checkReminders() }
    }
  }

  /** Pide al back los que tocan (los marca como avisados) y enseña una notificación por cada uno */
  private func checkReminders() {
    guard let baseURL, var parts = URLComponents(url: baseURL, resolvingAgainstBaseURL: false) else { return }
    let format = DateFormatter()
    format.locale = Locale(identifier: "en_US_POSIX")
    format.dateFormat = "yyyy-MM-dd'T'HH:mm:ss"
    parts.path = "/api/reminders/notify"
    parts.query = nil
    parts.queryItems = [URLQueryItem(name: "now", value: format.string(from: Date()))]
    guard let url = parts.url else { return }
    var request = URLRequest(url: url, timeoutInterval: 15)
    request.httpMethod = "POST"
    URLSession.shared.dataTask(with: request) { data, response, _ in
      // Atlas parado o reiniciándose: se vuelve a intentar en la siguiente vuelta
      guard (response as? HTTPURLResponse)?.statusCode == 200, let data,
        let due = try? JSONDecoder().decode([DueReminder].self, from: data), !due.isEmpty
      else { return }
      Task { @MainActor in self.show(due) }
    }.resume()
  }

  private func show(_ due: [DueReminder]) {
    for r in due {
      let content = UNMutableNotificationContent()
      content.title = "Recordatorio"
      content.body = r.text
      if let link = r.linkLabel, !link.isEmpty { content.subtitle = link }
      content.sound = .default
      content.userInfo = ["id": r.id]
      UNUserNotificationCenter.current().add(
        UNNotificationRequest(identifier: "recordatorio-\(r.id)-\(Date().timeIntervalSince1970)", content: content, trigger: nil))
    }
    // La campana de la web se pone al día
    webView.evaluateJavaScript("window.dispatchEvent(new Event('atlas-recordatorios'))", completionHandler: nil)
  }

  // Con Atlas delante también se enseña el aviso
  nonisolated func userNotificationCenter(
    _ center: UNUserNotificationCenter, willPresent notification: UNNotification,
    withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    completionHandler([.banner, .list, .sound])
  }

  // Pulsar el aviso: la ventana al frente y la web abre lo que enlaza el recordatorio
  nonisolated func userNotificationCenter(
    _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
    withCompletionHandler completionHandler: @escaping () -> Void
  ) {
    let id = response.notification.request.content.userInfo["id"] as? Int
    Task { @MainActor in
      if self.window.isMiniaturized { self.window.deminiaturize(nil) }
      self.window.makeKeyAndOrderFront(nil)
      NSApp.activate(ignoringOtherApps: true)
      if let id {
        _ = try? await self.webView.evaluateJavaScript(
          "window.dispatchEvent(new CustomEvent('atlas-recordatorio', { detail: \(id) }))")
      }
      completionHandler()
    }
  }

  // MARK: - Actualizaciones

  /// Hoja con una rueda girando y un texto, para que se vea que está trabajando; se quita con window.endSheet
  private func showProgress(_ message: String) -> NSWindow {
    let spinner = NSProgressIndicator()
    spinner.style = .spinning
    spinner.controlSize = .regular
    spinner.startAnimation(nil)
    let label = NSTextField(labelWithString: message)
    label.font = .boldSystemFont(ofSize: NSFont.systemFontSize)
    let stack = NSStackView(views: [spinner, label])
    stack.orientation = .horizontal
    stack.spacing = 12
    stack.edgeInsets = NSEdgeInsets(top: 24, left: 28, bottom: 24, right: 28)
    let sheet = NSPanel(
      contentRect: NSRect(x: 0, y: 0, width: 320, height: 80),
      styleMask: [.titled], backing: .buffered, defer: false)
    sheet.contentView = stack
    window.beginSheet(sheet)
    return sheet
  }

  /// onCancel: qué hacer con "Ahora no" (al abrir, arrancar Atlas; desde el botón, nada)
  private func askUpdate(_ changes: String, onCancel: (() -> Void)? = nil) {
    let list = changes.split(separator: "\n").map { "• \($0)" }.joined(separator: "\n")
    let alert = NSAlert()
    alert.messageText = "Hay una actualización de Atlas"
    alert.informativeText = "\(list)\n\nAtlas se cerrará, se actualizará y se volverá a abrir. Puede tardar unos minutos."
    alert.addButton(withTitle: "Actualizar")
    alert.addButton(withTitle: "Ahora no")
    alert.beginSheetModal(for: window) { response in
      if response == .alertFirstButtonReturn {
        self.update()
      } else if let onCancel {
        onCancel()
      } else {
        self.launch()
      }
    }
  }

  /// Lanza actualizar_app.sh, que sigue cuando la app se cierra y la vuelve a abrir al terminar
  private func update() {
    let updater = ((script as NSString).deletingLastPathComponent as NSString)
      .appendingPathComponent("actualizar_app.sh")
    let process = Process()
    process.executableURL = URL(fileURLWithPath: "/bin/bash")
    process.arguments = [updater, String(ProcessInfo.processInfo.processIdentifier)]
    process.standardInput = FileHandle.nullDevice
    process.standardOutput = FileHandle.nullDevice
    process.standardError = FileHandle.nullDevice
    do {
      try process.run()
      NSApp.terminate(nil)
    } catch {
      let alert = NSAlert()
      alert.messageText = "No se ha podido actualizar"
      alert.informativeText = "No he podido ejecutar \(updater): \(error.localizedDescription)"
      alert.beginSheetModal(for: window) { _ in self.launch() }
    }
  }

  private func showUpdated(_ changes: String) {
    let alert = NSAlert()
    alert.messageText = "Actualizado"
    alert.informativeText = changes.isEmpty ? "Atlas ya tiene la última versión." : "Novedades:\n\(changes)"
    alert.beginSheetModal(for: window)
  }

  private func fail(_ message: String) {
    let alert = NSAlert()
    alert.messageText = "Atlas no ha podido arrancar"
    alert.informativeText = message
    alert.runModal()
    NSApp.terminate(nil)
  }

  // MARK: - Ventana y menús

  private func buildWindow() {
    let config = WKWebViewConfiguration()
    config.userContentController.add(self, name: "atlas")
    // Los avisos de los recordatorios los da la app: la web no tiene que hacerlo
    config.userContentController.addUserScript(
      WKUserScript(source: "window.atlasNotifica = true;", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    webView = WKWebView(frame: .zero, configuration: config)
    webView.navigationDelegate = self
    webView.uiDelegate = self
    webView.allowsBackForwardNavigationGestures = true
    webView.underPageBackgroundColor = Self.background
    webView.pageZoom = UserDefaults.standard.object(forKey: zoomKey) as? CGFloat ?? 1
    if #available(macOS 13.3, *) { webView.isInspectable = true }

    window = NSWindow(
      contentRect: NSRect(x: 0, y: 0, width: 1440, height: 900),
      styleMask: [.titled, .closable, .miniaturizable, .resizable],
      backing: .buffered, defer: false)
    window.title = "Atlas"
    window.backgroundColor = Self.background
    window.appearance = NSAppearance(named: .darkAqua)
    window.minSize = NSSize(width: 480, height: 360)
    window.contentView = webView
    window.delegate = self
    window.isReleasedWhenClosed = false
    window.tabbingMode = .disallowed
    window.center()
    window.setFrameAutosaveName("AtlasVentana")
    window.makeKeyAndOrderFront(nil)

    titleObservation = webView.observe(\.title) { [weak self] web, _ in
      Task { @MainActor in
        guard let self, let title = web.title, !title.isEmpty else { return }
        self.window.title = title
      }
    }
  }

  private func buildMenu() {
    let main = NSMenu()

    let appMenu = NSMenu()
    appMenu.addItem(withTitle: "Acerca de Atlas", action: #selector(showAbout), keyEquivalent: "")
    appMenu.addItem(.separator())
    appMenu.addItem(withTitle: "Ocultar Atlas", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
    let others = appMenu.addItem(withTitle: "Ocultar otros", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
    others.keyEquivalentModifierMask = [.command, .option]
    appMenu.addItem(withTitle: "Mostrar todo", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
    appMenu.addItem(.separator())
    appMenu.addItem(withTitle: "Salir de Atlas", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    add(appMenu, title: "Atlas", to: main)

    // Sin este menú no funcionan ⌘C, ⌘V, ⌘Z… dentro de la web
    let edit = NSMenu(title: "Edición")
    edit.addItem(withTitle: "Deshacer", action: Selector(("undo:")), keyEquivalent: "z")
    edit.addItem(withTitle: "Rehacer", action: Selector(("redo:")), keyEquivalent: "Z")
    edit.addItem(.separator())
    edit.addItem(withTitle: "Cortar", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
    edit.addItem(withTitle: "Copiar", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
    edit.addItem(withTitle: "Pegar", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
    edit.addItem(withTitle: "Seleccionar todo", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
    add(edit, title: "Edición", to: main)

    let view = NSMenu(title: "Visualización")
    view.addItem(withTitle: "Recargar", action: #selector(reload), keyEquivalent: "r")
    view.addItem(.separator())
    view.addItem(withTitle: "Tamaño real", action: #selector(zoomReset), keyEquivalent: "0")
    view.addItem(withTitle: "Ampliar", action: #selector(zoomIn), keyEquivalent: "+")
    view.addItem(withTitle: "Ampliar", action: #selector(zoomIn), keyEquivalent: "=").isHidden = true
    view.addItem(withTitle: "Reducir", action: #selector(zoomOut), keyEquivalent: "-")
    view.addItem(.separator())
    let full = view.addItem(withTitle: "Pantalla completa", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
    full.keyEquivalentModifierMask = [.command, .control]
    add(view, title: "Visualización", to: main)

    let nav = NSMenu(title: "Ir")
    nav.addItem(withTitle: "Atrás", action: #selector(goBack), keyEquivalent: "[")
    nav.addItem(withTitle: "Adelante", action: #selector(goForward), keyEquivalent: "]")
    add(nav, title: "Ir", to: main)

    let win = NSMenu(title: "Ventana")
    win.addItem(withTitle: "Minimizar", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
    win.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
    win.addItem(withTitle: "Cerrar", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
    add(win, title: "Ventana", to: main)
    NSApp.windowsMenu = win

    NSApp.mainMenu = main
  }

  private func add(_ menu: NSMenu, title: String, to main: NSMenu) {
    let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
    item.submenu = menu
    main.addItem(item)
  }

  @objc private func showAbout() {
    NSApp.orderFrontStandardAboutPanel(options: [
      NSApplication.AboutPanelOptionKey(rawValue: "Copyright"):
        "Hecho por Deskout. 2026.\nCopyright ©appuccino. Si lo copias, al menos invítame a un café.\nNingún abogado fue consultado durante el desarrollo de esta app.",
    ])
  }

  @objc private func reload() {
    if webView.url?.scheme == "http" { webView.reload() } else if let baseURL { webView.load(URLRequest(url: baseURL)) }
  }
  @objc private func goBack() { webView.goBack() }
  @objc private func goForward() { webView.goForward() }
  @objc private func zoomIn() { setZoom(webView.pageZoom + 0.1) }
  @objc private func zoomOut() { setZoom(webView.pageZoom - 0.1) }
  @objc private func zoomReset() { setZoom(1) }

  private func setZoom(_ value: CGFloat) {
    let zoom = min(max((value * 10).rounded() / 10, 0.5), 2)
    webView.pageZoom = zoom
    UserDefaults.standard.set(zoom, forKey: zoomKey)
  }

  // MARK: - Navegación: lo de fuera de Atlas se abre en el navegador

  private func isAtlas(_ url: URL) -> Bool {
    guard let scheme = url.scheme else { return false }
    if ["about", "blob", "data"].contains(scheme) { return true }
    return url.host == baseURL?.host && url.port == baseURL?.port
  }

  func webView(
    _ webView: WKWebView, decidePolicyFor action: WKNavigationAction, preferences: WKWebpagePreferences,
    decisionHandler: @escaping @MainActor (WKNavigationActionPolicy, WKWebpagePreferences) -> Void
  ) {
    if action.shouldPerformDownload {
      decisionHandler(.download, preferences)
    } else if let url = action.request.url, baseURL != nil, !isAtlas(url) {
      NSWorkspace.shared.open(url)
      decisionHandler(.cancel, preferences)
    } else {
      decisionHandler(.allow, preferences)
    }
  }

  func webView(
    _ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
    decisionHandler: @escaping @MainActor (WKNavigationResponsePolicy) -> Void
  ) {
    let disposition = (response.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition") ?? ""
    let attachment = disposition.lowercased().hasPrefix("attachment")
    decisionHandler(attachment || !response.canShowMIMEType ? .download : .allow)
  }

  // Enlaces con target="_blank" (los del Cerebro, por ejemplo)
  func webView(
    _ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
    for action: WKNavigationAction, windowFeatures: WKWindowFeatures
  ) -> WKWebView? {
    if let url = action.request.url {
      if isAtlas(url) { webView.load(action.request) } else { NSWorkspace.shared.open(url) }
    }
    return nil
  }

  // MARK: - Descargas (exportar espacio, diagramas…): a ~/Descargas, como el navegador

  func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
    download.delegate = self
  }

  func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
    download.delegate = self
  }

  func download(
    _ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
    completionHandler: @escaping @MainActor (URL?) -> Void
  ) {
    let folder = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
    let name = suggestedFilename.isEmpty ? "descarga" : suggestedFilename
    let base = (name as NSString).deletingPathExtension
    let ext = (name as NSString).pathExtension
    var target = folder.appendingPathComponent(name)
    var n = 1
    while FileManager.default.fileExists(atPath: target.path) {
      target = folder.appendingPathComponent(ext.isEmpty ? "\(base) (\(n))" : "\(base) (\(n)).\(ext)")
      n += 1
    }
    completionHandler(target)
  }

  func downloadDidFinish(_ download: WKDownload) {
    // Hace botar la pila de Descargas del Dock, como Safari
    if let path = download.progress.fileURL?.path {
      DistributedNotificationCenter.default().post(
        name: Notification.Name("com.apple.DownloadFileFinished"), object: path)
    }
  }

  func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
    let alert = NSAlert()
    alert.messageText = "No se ha podido descargar"
    alert.informativeText = error.localizedDescription
    alert.beginSheetModal(for: window)
  }

  // MARK: - Diálogos de la web

  // <input type="file"> (importar espacio, adjuntos…)
  func webView(
    _ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor ([URL]?) -> Void
  ) {
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection
    panel.canChooseDirectories = parameters.allowsDirectories
    panel.canChooseFiles = true
    panel.beginSheetModal(for: window) { result in
      completionHandler(result == .OK ? panel.urls : nil)
    }
  }

  func webView(
    _ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor () -> Void
  ) {
    let alert = NSAlert()
    alert.messageText = message
    alert.beginSheetModal(for: window) { _ in completionHandler() }
  }

  func webView(
    _ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (Bool) -> Void
  ) {
    let alert = NSAlert()
    alert.messageText = message
    alert.addButton(withTitle: "Aceptar")
    alert.addButton(withTitle: "Cancelar")
    alert.beginSheetModal(for: window) { completionHandler($0 == .alertFirstButtonReturn) }
  }

  // MARK: - Estilo

  /// El --color-bg de la app, para que no haya destellos blancos al cargar
  private static let background = NSColor(srgbRed: 15 / 255, green: 17 / 255, blue: 23 / 255, alpha: 1)

  private static func loadingPage(_ text: String) -> String {
    """
    <!doctype html><meta charset="utf-8">
    <style>
      html, body { height: 100%; margin: 0; background: #0f1117; color: #8b93a7;
        font: 15px -apple-system, system-ui, sans-serif; display: grid; place-items: center; }
      .s { width: 22px; height: 22px; margin: 0 auto 14px; border-radius: 50%;
        border: 2px solid #2a2f3d; border-top-color: #38bdf8; animation: r 0.8s linear infinite; }
      @keyframes r { to { transform: rotate(360deg); } }
    </style>
    <div><div class="s"></div>\(text)</div>
    """
  }
}

@main
enum AtlasApp {
  static func main() {
    let app = NSApplication.shared
    let delegate = AppDelegate()
    app.delegate = delegate
    app.setActivationPolicy(.regular)
    app.run()
  }
}
