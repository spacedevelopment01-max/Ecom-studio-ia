// La fenêtre de Clap sous Windows (depuis 2.37) : un vrai programme « Clap.exe », avec son icône à lui dans la barre des
// tâches (nette à toutes les tailles) et quand on l'épingle (jamais le logo d'Edge). Il affiche la page de Clap avec le
// moteur d'affichage de Windows (WebView2, déjà présent sur Windows 10 et 11).
// Construit sur l'ordinateur du client à l'installation (lanceurs\fenetre.ps1, avec le compilateur de Windows) dans
// .clap\systeme\fenetre-clap\. Écrit en C# 5 (celui du compilateur livré avec Windows).
//   - une seule fenêtre : rouvrir Clap ramène celle qui est déjà ouverte ;
//   - Clap ne tourne pas, ou c'est une ancienne version qui tourne encore : il lance « lanceur.ps1 -Cache -SansFenetre »
//     (qui arrête l'ancienne et démarre la bonne), puis attend qu'elle réponde ;
//   - si le moteur d'affichage manque : la fenêtre d'application d'Edge, comme avant 2.37.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: System.Reflection.AssemblyTitle("Clap")]
[assembly: System.Reflection.AssemblyProduct("Clap")]
[assembly: System.Reflection.AssemblyDescription("Clap, l'atelier de vidéos")]

static class Programme {
	const string ADRESSE = "http://clap.localhost:4317/";
	const string PING = "http://127.0.0.1:4317/api/ping";
	public static string Racine;   // le dossier .clap

	[DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int pid);

	[STAThread]
	static void Main(string[] args) {
		Racine = TrouverRacine();
		bool premier;
		Mutex m = new Mutex(true, "Local\\ClapFenetre", out premier);
		EventWaitHandle montrer = new EventWaitHandle(false, EventResetMode.AutoReset, "Local\\ClapFenetreMontrer");
		if (!premier) { AllowSetForegroundWindow(-1); montrer.Set(); return; }   // déjà ouverte : on la ramène devant
		Application.EnableVisualStyles();
		Application.SetCompatibleTextRenderingDefault(false);
		Fenetre f = new Fenetre(montrer);
		Application.Run(f);
		GC.KeepAlive(m);
	}

	static string TrouverRacine() {
		string d = AppDomain.CurrentDomain.BaseDirectory;
		for (int i = 0; i < 5 && d != null; i++) {
			if (File.Exists(Path.Combine(d, "app\\serveur.mjs"))) return d.TrimEnd('\\');
			DirectoryInfo p = Directory.GetParent(d.TrimEnd('\\')); d = p == null ? null : p.FullName;
		}
		return Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..\\.."));
	}

	public static string Version() {
		try { return File.ReadAllText(Path.Combine(Racine, "VERSION")).Trim(); } catch { return ""; }
	}

	/** la version de Clap qui répond, ou null s'il ne répond pas */
	public static string VersionQuiRepond() {
		try {
			HttpWebRequest r = (HttpWebRequest)WebRequest.Create(PING);
			r.Timeout = 3000; r.ReadWriteTimeout = 3000; r.Proxy = null;
			using (WebResponse w = r.GetResponse())
			using (StreamReader s = new StreamReader(w.GetResponseStream(), Encoding.UTF8)) {
				string t = s.ReadToEnd();
				if (t.IndexOf("\"clap\"") < 0) return null;
				// « lancee » : la version que ce Clap fait tourner ; un Clap d'avant 2.37 ne la donne pas (il faut le redémarrer)
				int i = t.IndexOf("\"lancee\"");
				if (i < 0) return "";
				int a = t.IndexOf('"', t.IndexOf(':', i) + 1), b = a < 0 ? -1 : t.IndexOf('"', a + 1);
				return (a < 0 || b < 0) ? "" : t.Substring(a + 1, b - a - 1);
			}
		} catch { return null; }
	}

	/** démarre (ou redémarre) le serveur de Clap, sans ouvrir d'autre fenêtre : le lanceur s'occupe de tout */
	public static void Demarrer() {
		string ps = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "WindowsPowerShell\\v1.0\\powershell.exe");
		string l = Path.Combine(Racine, "lanceurs\\lanceur.ps1");
		ProcessStartInfo i = new ProcessStartInfo(ps, "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"" + l + "\" -Cache -SansFenetre");
		i.UseShellExecute = false; i.CreateNoWindow = true; i.WorkingDirectory = Racine;
		Process.Start(i);
	}

	public static void Journal(string t) {
		try { File.AppendAllText(Path.Combine(Racine, "donnees\\fenetre.log"), DateTime.Now.ToString("s") + "  " + t + "\r\n", Encoding.UTF8); } catch {}
	}
}

class Fenetre : Form {
	WebView2 vue;
	EventWaitHandle montrer;
	bool prete = false, enAttente = false, fermee = false;
	string fichierPlace;

	[DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
	[DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
	[DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
	[DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int attribut, ref int valeur, int taille);
	bool sombre = true;   // le thème de la page (Coulisses › Aide › Apparence), retenu pour la prochaine ouverture
	string fichierTheme;

	public Fenetre(EventWaitHandle montrer) {
		this.montrer = montrer;
		Text = "Clap";
		StartPosition = FormStartPosition.CenterScreen;
		AutoScaleMode = AutoScaleMode.Dpi;
		MinimumSize = new Size(420, 520);
		string ico = Path.Combine(Programme.Racine, "app\\images\\clap.ico");
		try { Icon = File.Exists(ico) ? new Icon(ico) : Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch {}
		fichierPlace = Path.Combine(Programme.Racine, "systeme\\fenetre-place.txt");
		fichierTheme = Path.Combine(Programme.Racine, "systeme\\fenetre-theme.txt");
		try { sombre = File.ReadAllText(fichierTheme).Trim() != "clair"; } catch {}
		BackColor = sombre ? Color.FromArgb(11, 13, 28) : Color.FromArgb(245, 243, 238);
		Placer();
		vue = new WebView2();
		vue.Dock = DockStyle.Fill;
		vue.DefaultBackgroundColor = BackColor;
		Controls.Add(vue);
		Load += Charger;
		HandleCreated += delegate { IconesNettes(ico); Barre(); };
		FormClosing += delegate { fermee = true; Retenir(); };
		Thread t = new Thread(Ecouter); t.IsBackground = true; t.Start();
	}

	// l'icône de la barre des tâches et du titre, chacune prise à sa vraie taille dans le fichier (jamais agrandie)
	void IconesNettes(string ico) {
		try {
			if (!File.Exists(ico)) return;
			int g = GetSystemMetrics(11), p = GetSystemMetrics(49);   // SM_CXICON, SM_CXSMICON (à l'échelle de l'écran)
			Icon grande = new Icon(ico, g, g), petite = new Icon(ico, p, p);
			SendMessage(Handle, 0x80, (IntPtr)1, grande.Handle);   // WM_SETICON, ICON_BIG
			SendMessage(Handle, 0x80, (IntPtr)0, petite.Handle);   // ICON_SMALL
		} catch {}
	}

	// la barre de titre aux couleurs de Clap (jamais la barre blanche de Windows) : sombre ou claire comme la page.
	// Windows 11 prend la couleur exacte ; Windows 10 passe la barre en sombre ou en clair.
	void Barre() {
		try {
			int v = sombre ? 1 : 0;
			if (DwmSetWindowAttribute(Handle, 20, ref v, 4) != 0) DwmSetWindowAttribute(Handle, 19, ref v, 4);   // mode sombre
			int fond = sombre ? Rvb(11, 13, 28) : Rvb(245, 243, 238), texte = sombre ? Rvb(238, 240, 255) : Rvb(21, 23, 43), bord = sombre ? Rvb(42, 49, 99) : Rvb(218, 213, 201);
			DwmSetWindowAttribute(Handle, 35, ref fond, 4);    // couleur de la barre
			DwmSetWindowAttribute(Handle, 36, ref texte, 4);   // couleur du titre
			DwmSetWindowAttribute(Handle, 34, ref bord, 4);    // couleur du bord
		} catch {}
	}
	static int Rvb(int r, int v, int b) { return r | (v << 8) | (b << 16); }

	// rouvrir Clap alors qu'il est ouvert : cette fenêtre revient devant
	void Ecouter() {
		while (true) {
			montrer.WaitOne();
			try { BeginInvoke((MethodInvoker)delegate {
				if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
				Show(); Activate(); SetForegroundWindow(Handle);
			}); } catch {}
		}
	}

	void Placer() {
		int w = 1280, h = 860;
		try {
			string[] v = File.ReadAllText(fichierPlace).Trim().Split(',');
			Rectangle r = new Rectangle(int.Parse(v[0]), int.Parse(v[1]), int.Parse(v[2]), int.Parse(v[3]));
			bool visible = false;
			foreach (Screen s in Screen.AllScreens) if (s.WorkingArea.IntersectsWith(r)) visible = true;
			if (visible && r.Width >= 420 && r.Height >= 520) { StartPosition = FormStartPosition.Manual; Bounds = r; if (v.Length > 4 && v[4] == "1") WindowState = FormWindowState.Maximized; return; }
		} catch {}
		Rectangle e = Screen.PrimaryScreen.WorkingArea;
		float k = 1; try { using (Graphics g = Graphics.FromHwnd(IntPtr.Zero)) k = g.DpiX / 96f; } catch {} if (k < 1) k = 1;
		w = Math.Min((int)(w * k), e.Width - 40); h = Math.Min((int)(h * k), e.Height - 40);
		Size = new Size(w, h);
	}

	void Retenir() {
		try {
			Rectangle r = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
			File.WriteAllText(fichierPlace, r.X + "," + r.Y + "," + r.Width + "," + r.Height + "," + (WindowState == FormWindowState.Maximized ? "1" : "0"));
		} catch {}
	}

	async void Charger(object o, EventArgs e) {
		try {
			// le petit fichier qui relie la fenêtre au moteur d'affichage de Windows : celui de l'architecture de ce processus
			// (x64, x86 ou arm64), dit explicitement (la bibliothèque ne le trouve pas toute seule dans ces dossiers)
			string arch = (Environment.GetEnvironmentVariable("PROCESSOR_ARCHITECTURE") ?? "").ToUpperInvariant();
			string sous = arch == "ARM64" ? "arm64" : (Environment.Is64BitProcess ? "x64" : "x86");
			string loader = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, sous);
			if (File.Exists(Path.Combine(loader, "WebView2Loader.dll"))) CoreWebView2Environment.SetLoaderDllFolderPath(loader);
			string donnees = Path.Combine(Programme.Racine, "systeme\\fenetre-donnees");
			CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, donnees, null);
			await vue.EnsureCoreWebView2Async(env);
		} catch (Exception x) {
			// le moteur d'affichage de Windows manque : la fenêtre d'application d'Edge, comme avant
			Programme.Journal("moteur d'affichage indisponible : " + x.Message);
			try { ProcessStartInfo i = new ProcessStartInfo("msedge.exe", "--app=" + ADRESSE_SANS_BARRE() + " --user-data-dir=\"" + Path.Combine(Programme.Racine, "systeme\\fenetre") + "\" --no-first-run --no-default-browser-check"); i.UseShellExecute = true; Process.Start(i); }
			catch { try { Process.Start("http://localhost:4317/"); } catch {} }
			fermee = true; Close(); return;
		}
		CoreWebView2 c = vue.CoreWebView2;
		c.Settings.AreDevToolsEnabled = false;
		c.Settings.IsStatusBarEnabled = false;
		c.Settings.IsZoomControlEnabled = true;
		// un lien qui sort de Clap (aide, achat, réseaux) : le navigateur habituel
		c.NewWindowRequested += delegate(object s, CoreWebView2NewWindowRequestedEventArgs a) {
			a.Handled = true;
			// une fenêtre vide (« about:blank ») n'est jamais envoyée à Windows : il ne sait pas l'ouvrir
			if (!(a.Uri.StartsWith("http://") || a.Uri.StartsWith("https://") || a.Uri.StartsWith("mailto:"))) return;
			try { Process.Start(new ProcessStartInfo(a.Uri) { UseShellExecute = true }); } catch {}
		};
		c.NavigationStarting += delegate(object s, CoreWebView2NavigationStartingEventArgs a) {
			if (a.Uri.StartsWith("data:") || a.Uri.StartsWith("about:") || ChezClap(a.Uri)) return;
			a.Cancel = true;
			if (!(a.Uri.StartsWith("http://") || a.Uri.StartsWith("https://") || a.Uri.StartsWith("mailto:"))) return;
			try { Process.Start(new ProcessStartInfo(a.Uri) { UseShellExecute = true }); } catch {}
		};
		// « Quitter Clap » : la page ferme sa fenêtre
		c.WindowCloseRequested += delegate { fermee = true; Close(); };
		// Clap s'est arrêté pendant que la fenêtre était ouverte : on le dit, avec un bouton pour le rouvrir
		c.NavigationCompleted += delegate(object s, CoreWebView2NavigationCompletedEventArgs a) {
			// une navigation annulée (un lien envoyé au navigateur habituel) n'est pas un arrêt de Clap
			if (!a.IsSuccess && a.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled) return;
			if (!a.IsSuccess && prete && !enAttente && !fermee) { prete = false; Message("Clap s'est arrêté.", "Il ne répond plus. Rouvre-le : ce que tu faisais reprend où il en était.", "Rouvrir Clap"); }
		};
		c.WebMessageReceived += delegate(object s, CoreWebView2WebMessageReceivedEventArgs a) {
			string t = ""; try { t = a.TryGetWebMessageAsString(); } catch {}
			if (t == "reessayer") Ouvrir();
			else if (t == "theme:clair" || t == "theme:sombre") {
				bool s2 = t == "theme:sombre";
				if (s2 != sombre) { sombre = s2; try { File.WriteAllText(fichierTheme, sombre ? "sombre" : "clair"); } catch {} }
				BackColor = sombre ? Color.FromArgb(11, 13, 28) : Color.FromArgb(245, 243, 238);
				try { vue.DefaultBackgroundColor = BackColor; } catch {}
				Barre();
			}
		};
		Ouvrir();
	}

	static string ADRESSE_SANS_BARRE() { return "http://clap.localhost:4317"; }
	static bool ChezClap(string u) {
		return u.StartsWith("http://clap.localhost:4317") || u.StartsWith("http://localhost:4317") || u.StartsWith("http://127.0.0.1:4317");
	}

	// attendre que la bonne version de Clap réponde (la démarrer si besoin), puis afficher sa page
	async void Ouvrir() {
		if (enAttente) return;
		enAttente = true;
		Message("Clap s'ouvre…", "", null);
		string attendue = Programme.Version();
		string v = await Task.Run(() => Programme.VersionQuiRepond());
		bool lance = false;
		DateTime fin = DateTime.Now.AddSeconds(150), accepter = fin;
		while (!fermee) {
			if (v != null && (attendue == "" || v == attendue)) break;
			if (v != null && lance && DateTime.Now > accepter) break;   // un Clap répond après le redémarrage : on l'affiche
			if (!lance) {
				accepter = DateTime.Now.AddSeconds(45);
				Programme.Journal(v == null ? "Clap ne répond pas : démarrage" : "une autre version de Clap tourne (" + v + ", attendue " + attendue + ") : redémarrage");
				try { Programme.Demarrer(); } catch (Exception x) { Programme.Journal("démarrage impossible : " + x.Message); }
				lance = true;
			}
			if (DateTime.Now > fin) break;
			await Task.Delay(1000);
			v = await Task.Run(() => Programme.VersionQuiRepond());
		}
		enAttente = false;
		if (fermee) return;
		if (v == null) {
			Programme.Journal("Clap n'a pas démarré à temps");
			Message("Clap ne démarre pas.", "Redémarre l'ordinateur, puis rouvre Clap. Si ça recommence, écris-nous à shortsclap@gmail.com.", "Réessayer");
			return;
		}
		prete = true;
		vue.CoreWebView2.Navigate("http://clap.localhost:4317/");
	}

	void Message(string titre, string texte, string bouton) {
		string b = bouton == null ? "<div class='r'></div>" : "<button onclick=\"chrome.webview.postMessage('reessayer')\">" + H(bouton) + "</button>";
		string fond = sombre ? "#0b0d1c" : "#f5f3ee", encre = sombre ? "#eef0ff" : "#15172b", doux = sombre ? "#a6acd6" : "#4b5070";
		string html = "<!doctype html><html lang='fr'><meta charset='utf-8'><style>"
			+ "html,body{height:100%;margin:0;background:" + fond + ";color:" + encre + ";font:16px/1.5 'Segoe UI',system-ui,sans-serif}"
			+ "body{display:grid;place-items:center;text-align:center}main{max-width:460px;padding:24px}"
			+ "h1{font-size:22px;font-weight:600;margin:18px 0 8px}p{color:" + doux + ";margin:0 0 20px}"
			+ "button{background:#ffc83d;color:#1a1408;border:0;border-radius:999px;padding:12px 22px;font:600 15px 'Segoe UI',sans-serif;cursor:pointer}"
			+ ".r{width:28px;height:28px;margin:6px auto;border:3px solid #3a352d;border-top-color:#ffc83d;border-radius:50%;animation:t 0.9s linear infinite}"
			+ "@keyframes t{to{transform:rotate(360deg)}}</style><main><h1>" + H(titre) + "</h1>"
			+ (texte == "" ? "" : "<p>" + H(texte) + "</p>") + b + "</main></html>";
		try { vue.CoreWebView2.NavigateToString(html); } catch {}
	}

	static string H(string t) { return t.Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;"); }
}
