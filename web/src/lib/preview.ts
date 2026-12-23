// Login screen for preview builds (chilimigras.com/dev/).
// This only keeps casual visitors out: the site is static, so the pages themselves are public
// to anyone who reads the page source. Do not reuse these passwords anywhere else.
//
// Each entry is SHA-256 of SALT + "username:password" (username in lowercase).
// To add a login, run:
//   python3 -c 'import hashlib,sys; print(hashlib.sha256(("chilimigras-preview:"+sys.argv[1]+":"+sys.argv[2]).encode()).hexdigest())' NAME PASSWORD

export const PREVIEW = Boolean(process.env.NEXT_PUBLIC_BASE_PATH);
export const SALT = "chilimigras-preview:";
export const STORAGE_KEY = "chilimigras:preview-login";

export const LOGIN_HASHES = [
  "66a9597a2f456143fc612c6f5541191c19809643422b50d296c86eb46e705bfa", // rykken
  "fb9cf0b24fb2ab03dc8a94f435db0e13cf044fdd4f8d735434cf94fc80bc52d7", // eleanor
];

// Runs before the page paints: locks the page unless this browser has already signed in.
export const GATE_SCRIPT = `(function(){var ok=false;try{ok=${JSON.stringify(
  LOGIN_HASHES,
)}.indexOf(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}))>=0}catch(e){}if(!ok)document.documentElement.setAttribute("data-gate","locked")})()`;
