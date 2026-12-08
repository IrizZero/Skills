// Words the dictionary does not hold that are still right, so a dictionary
// guess must leave them alone: common software terms, and common Malay
// words (the mod corrects English only). The person's own additions are
// kept in the store, not here: /autocorrect keep <word>.
const RAW = `
api apis app apps arg args async auth autocomplete backend backends backlog
bool boolean changelog cli codebase config configs const cron css csv
dataset dev devops dict diff diffs dns docker dotnet dropdown dto enum env
eslint favicon frontend frontends func geofence github gitignore gpu gui
hostname html http https init json jwt kanban kotlin kubernetes linux
livestream localhost login logout lookup macos metadata middleware mongo
mqtt mysql namespace navbar nginx npm nuget oauth onboarding param params
plugin plugins popup postgres powershell prod pytest python razor readme
rebase redis refactor regex repo repos rtmp runbook runtime sdk signin
signup sql sqlite src ssh ssl stderr stdin stdout subagent subagents
subfolder sudo svg tls todo tooltip typescript ubuntu uint unix uptime uri
url urls utf uuid viewport vscode webhook webhooks webrtc websocket wifi
worktree worktrees xml yaml yolo lidar geotag orthomosaic chainage
anthropic claude codex openai gemini opus sonnet haiku fable serena
compat threejs blander algo prio zoho

sudah belum tidak boleh untuk dengan selamat terima kasih kerana tetapi
supaya kepada daripada dalam antara semua setiap banyak sedikit besar kecil
betul salah macam kenapa bagaimana siapa nanti lepas sebelum selepas
sekarang tadi esok semalam minggu bulan tahun kerja rumah pejabat orang
kawan encik puan tuan saya awak kami kita mereka anda tiada jadi buat ambil
hantar tunggu tengok lihat dengar cakap tanya jawab faham tahu mahu hendak
perlu mesti harus cuba guna pakai buka tutup masuk keluar naik turun datang
pergi balik sampai mula habis siap lagi juga sahaja saja damai sungai jalan
kereta keretapi stesen landasan pagar longkang cerun jambatan terowong
penyelenggaraan laporan gambar peta kawasan pasal sebab okay maaf tolong
sila baik bagus cantik susah senang cepat lambat baru lama sistem laman
papar utama pengguna senarai tambah padam simpan cari projek fasa sesi
`

export const TERMS: ReadonlySet<string> = new Set(RAW.split(/\s+/).filter(word => word !== ''))

// Misspellings whose meant word cannot be told from the word alone ("whater"
// was once "whether" and once "weather" in real use). The dictionary never
// guesses them: no guess is better than a wrong one. The model, which reads
// the sentence, may still correct them.
export const UNSURE: ReadonlySet<string> = new Set([
  'whater',
  'tigged',
  'lient',
  'ance',
  // Half of a word typed in two ("auto matic"), and a product name misspelt.
  'matic',
  'treejs',
])
