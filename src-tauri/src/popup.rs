//! Fenêtres flottantes natives : un contenu (GIF, image, vidéo) qui apparaît
//! par-dessus toutes les fenêtres, à un endroit précis de l'écran, puis disparaît.
//!
//! Répartition des rôles :
//! - Rust crée la fenêtre, choisit l'écran, calcule la position en pixels physiques,
//!   impose les limites (3 à 10 s) et garantit la fermeture (minuterie de sécurité).
//! - React (dans la fenêtre flottante) affiche le média, le texte et joue le son.

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager, Monitor, PhysicalPosition, PhysicalSize, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

/// Arguments du moteur WebView2. Ils doivent être IDENTIQUES pour toutes les fenêtres
/// (fenêtre principale : voir `additionalBrowserArgs` dans tauri.conf.json).
/// `--autoplay-policy=no-user-gesture-required` permet de jouer le son sans clic.
pub const BROWSER_ARGS: &str =
    "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required";

const MIN_DURATION_MS: u64 = 1_000;
const MAX_DURATION_MS: u64 = 15_000;
/// Marge entre la fenêtre et le bord de l'écran (pixels logiques).
const SCREEN_MARGIN: f64 = 24.0;
/// Délai supplémentaire avant la fermeture forcée (chargement du média, animation).
const SAFETY_EXTRA_MS: u64 = 5_000;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum ScreenPosition {
    TopLeft,
    TopRight,
    Center,
    BottomLeft,
    BottomRight,
    /// Endroit libre choisi par l'expéditeur (voir `custom_x` / `custom_y`)
    Custom,
}

/// Demande d'affichage envoyée par l'interface.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PopupRequest {
    /// Contenu à afficher (média, texte, son). Rust le transmet tel quel à la fenêtre.
    pub content: Value,
    pub position: ScreenPosition,
    pub duration_ms: u64,
    /// Taille souhaitée en pixels logiques (réduite si l'écran est trop petit).
    pub width: f64,
    pub height: f64,
    /// Index de l'écran (voir `list_monitors`). Par défaut : écran principal.
    pub monitor: Option<usize>,
    /// Position libre : centre de la fenêtre, en proportion de l'écran (0 à 1)
    #[serde(default)]
    pub custom_x: Option<f64>,
    #[serde(default)]
    pub custom_y: Option<f64>,
}

/// Ce que la fenêtre flottante récupère au démarrage.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PopupPayload {
    pub content: Value,
    pub duration_ms: u64,
}

struct ActivePopup {
    position: ScreenPosition,
    payload: PopupPayload,
}

#[derive(Default)]
pub struct PopupState {
    next_id: AtomicU64,
    popups: Mutex<HashMap<String, ActivePopup>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfo {
    pub index: usize,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub scale_factor: f64,
    pub primary: bool,
}

fn same_monitor(a: &Monitor, b: &Monitor) -> bool {
    a.position() == b.position() && a.size() == b.size()
}

fn pick_monitor(app: &AppHandle, index: Option<usize>) -> Result<Monitor, String> {
    let monitors = app.available_monitors().map_err(|e| e.to_string())?;
    if let Some(m) = index.and_then(|i| monitors.get(i)) {
        return Ok(m.clone());
    }
    if let Ok(Some(primary)) = app.primary_monitor() {
        return Ok(primary);
    }
    monitors.into_iter().next().ok_or_else(|| "Aucun écran détecté".into())
}

/// Calcule la position (coin haut-gauche) en pixels physiques dans la zone utile de l'écran
/// (sans la barre des tâches).
fn compute_position(monitor: &Monitor, size: PhysicalSize<u32>, position: ScreenPosition, custom: (f64, f64)) -> PhysicalPosition<i32> {
    let area = monitor.work_area();
    let margin = (SCREEN_MARGIN * monitor.scale_factor()).round() as i32;
    let (ax, ay) = (area.position.x, area.position.y);
    let (aw, ah) = (area.size.width as i32, area.size.height as i32);
    let (w, h) = (size.width as i32, size.height as i32);

    let (x, y) = match position {
        ScreenPosition::TopLeft => (ax + margin, ay + margin),
        ScreenPosition::TopRight => (ax + aw - w - margin, ay + margin),
        ScreenPosition::BottomLeft => (ax + margin, ay + ah - h - margin),
        ScreenPosition::BottomRight => (ax + aw - w - margin, ay + ah - h - margin),
        ScreenPosition::Center => (ax + (aw - w) / 2, ay + (ah - h) / 2),
        // Centre de la fenêtre à l'endroit choisi, sans jamais dépasser de l'écran
        ScreenPosition::Custom => {
            let cx = ax + (custom.0.clamp(0.0, 1.0) * aw as f64) as i32 - w / 2;
            let cy = ay + (custom.1.clamp(0.0, 1.0) * ah as f64) as i32 - h / 2;
            (cx.clamp(ax, (ax + aw - w).max(ax)), cy.clamp(ay, (ay + ah - h).max(ay)))
        }
    };
    PhysicalPosition::new(x, y)
}

/// Affiche la fenêtre SANS lui donner le focus clavier.
/// `window.show()` active la fenêtre sous Windows (elle volerait le clavier d'un jeu ou d'un
/// document) : on appelle donc directement `ShowWindow(SW_SHOWNOACTIVATE)` de Windows.
#[cfg(windows)]
fn show_without_focus(window: &WebviewWindow) -> Result<(), String> {
    #[link(name = "user32")]
    unsafe extern "system" {
        fn ShowWindow(hwnd: *mut std::ffi::c_void, cmd_show: i32) -> i32;
    }
    const SW_SHOWNOACTIVATE: i32 = 4;
    let hwnd = window.hwnd().map_err(|e| e.to_string())?;
    // SAFETY : `hwnd` est le handle valide de la fenêtre que l'on vient de créer.
    unsafe {
        ShowWindow(hwnd.0 as *mut std::ffi::c_void, SW_SHOWNOACTIVATE);
    }
    Ok(())
}

#[cfg(not(windows))]
fn show_without_focus(window: &WebviewWindow) -> Result<(), String> {
    window.show().map_err(|e| e.to_string())
}

/// Liste les écrans branchés (pour le réglage « Écran d'affichage »).
#[tauri::command]
pub fn list_monitors(app: AppHandle) -> Result<Vec<MonitorInfo>, String> {
    let primary = app.primary_monitor().ok().flatten();
    let monitors = app.available_monitors().map_err(|e| e.to_string())?;
    Ok(monitors
        .iter()
        .enumerate()
        .map(|(index, m)| MonitorInfo {
            index,
            name: m.name().cloned().unwrap_or_else(|| format!("Écran {}", index + 1)),
            width: m.size().width,
            height: m.size().height,
            scale_factor: m.scale_factor(),
            primary: primary.as_ref().is_some_and(|p| same_monitor(p, m)),
        })
        .collect())
}

/// Ouvre une fenêtre flottante. Commande asynchrone : sous Windows, créer une fenêtre
/// depuis une commande synchrone peut bloquer l'application.
#[tauri::command]
pub async fn show_popup(app: AppHandle, state: State<'_, PopupState>, request: PopupRequest) -> Result<String, String> {
    let duration_ms = request.duration_ms.clamp(MIN_DURATION_MS, MAX_DURATION_MS);
    let monitor = pick_monitor(&app, request.monitor)?;
    let scale = monitor.scale_factor();
    let area = *monitor.work_area();

    // Taille en pixels physiques, jamais plus grande que 90 % de l'écran
    let max_w = (area.size.width as f64 * 0.9) as u32;
    let max_h = (area.size.height as f64 * 0.9) as u32;
    let mut w = (request.width.max(80.0) * scale).round() as u32;
    let mut h = (request.height.max(80.0) * scale).round() as u32;
    let ratio = (max_w as f64 / w as f64).min(max_h as f64 / h as f64).min(1.0);
    w = (w as f64 * ratio).round() as u32;
    h = (h as f64 * ratio).round() as u32;
    let size = PhysicalSize::new(w, h);
    let custom = (request.custom_x.unwrap_or(0.5), request.custom_y.unwrap_or(0.5));
    let pos = compute_position(&monitor, size, request.position, custom);

    let label = format!("popup-{}", state.next_id.fetch_add(1, Ordering::Relaxed));

    // Un seul contenu par emplacement : le nouveau remplace l'ancien
    {
        let mut popups = state.popups.lock().map_err(|e| e.to_string())?;
        let replaced: Vec<String> = popups
            .iter()
            .filter(|(_, p)| p.position == request.position)
            .map(|(l, _)| l.clone())
            .collect();
        for old in replaced {
            popups.remove(&old);
            if let Some(win) = app.get_webview_window(&old) {
                let _ = win.destroy();
            }
        }
        popups.insert(
            label.clone(),
            ActivePopup {
                position: request.position,
                payload: PopupPayload { content: request.content, duration_ms },
            },
        );
    }

    let window = WebviewWindowBuilder::new(&app, &label, WebviewUrl::App("index.html".into()))
        .title("Nova")
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .focused(false)
        .focusable(false)
        .visible(false)
        .additional_browser_args(BROWSER_ARGS)
        .build()
        .map_err(|e| e.to_string())?;

    // Position puis taille, en pixels physiques : exactes quel que soit le zoom Windows de l'écran.
    // L'ordre compte : déplacer la fenêtre sur un écran au zoom différent change son échelle ;
    // fixer la taille ENSUITE force le contenu (WebView2) à se recalculer pour cet écran.
    window.set_position(pos).map_err(|e| e.to_string())?;
    window.set_size(size).map_err(|e| e.to_string())?;
    show_without_focus(&window)?;

    // Minuterie de sécurité : la fenêtre se ferme normalement d'elle-même,
    // mais elle ne doit jamais rester bloquée à l'écran.
    let app_handle = app.clone();
    let safety_label = label.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(duration_ms + SAFETY_EXTRA_MS));
        let state = app_handle.state::<PopupState>();
        if let Ok(mut popups) = state.popups.lock() {
            popups.remove(&safety_label);
        }
        if let Some(win) = app_handle.get_webview_window(&safety_label) {
            println!("[{safety_label}] fermeture forcée par la minuterie de sécurité");
            let _ = win.destroy();
        }
    });

    println!(
        "[{label}] ouverte : {:?}, {} ms, {}x{} px à ({}, {}) sur « {} »",
        request.position,
        duration_ms,
        w,
        h,
        pos.x,
        pos.y,
        monitor.name().map(String::as_str).unwrap_or("écran")
    );
    Ok(label)
}

/// Appelée par la fenêtre flottante au démarrage pour connaître son contenu.
#[tauri::command]
pub fn get_popup_payload(window: WebviewWindow, state: State<'_, PopupState>) -> Result<PopupPayload, String> {
    let popups = state.popups.lock().map_err(|e| e.to_string())?;
    popups
        .get(window.label())
        .map(|p| p.payload.clone())
        .ok_or_else(|| "Contenu introuvable".into())
}

/// Appelée par la fenêtre flottante quand son temps d'affichage est écoulé.
#[tauri::command]
pub async fn close_popup(window: WebviewWindow, state: State<'_, PopupState>) -> Result<(), String> {
    if let Ok(mut popups) = state.popups.lock() {
        popups.remove(window.label());
    }
    println!("[{}] fermée", window.label());
    window.destroy().map_err(|e| e.to_string())
}

/// Journal des fenêtres flottantes (chargement, lecture du son…), affiché dans le terminal.
#[tauri::command]
pub fn popup_log(window: WebviewWindow, message: String) {
    println!("[{}] {}", window.label(), message);
}
