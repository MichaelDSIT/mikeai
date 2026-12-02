# MikeAI — iPhone PWA starter

This is a Progressive Web App starter intended to be hosted on HTTPS and added to the iPhone Home Screen from Safari.

## Included
- Mobile-first MikeAI interface
- Chat history stored in browser local storage
- Editable personality prompt
- User-managed memory notes stored locally and optionally sent with chat requests
- Web search / URL launcher (opens websites in a separate browser tab)
- Image/video generation request panel for a configurable provider endpoint
- Offline app shell caching

## Important limitations
- This is a working front-end starter, not a complete autonomous AI model.
- No language model is bundled. Add an OpenAI-compatible chat-completions endpoint in Settings. This can be a server you control; the app itself does not require OpenAI.
- For a local/private model, run a compatible model server on a computer or home server you control and connect to it over your network. This starter does not run a large language model directly on the iPhone.
- Website content cannot reliably be embedded/read inside this PWA because many sites block framing and browser cross-origin rules prevent arbitrary page scraping. The Web tab opens sites separately.
- Media generation is provider-dependent. The starter sends `{ "prompt": "...", "type": "image" | "video" }`; many providers need a custom adapter, authentication, or a backend proxy.
- Do not put private API keys into a public deployment. The optional chat key is stored in this browser on the device; a production app should use a secure backend.
- Chat and memory are local to this browser installation. Clearing website data may erase them; there is no cloud sync or encryption in this starter.

## Publish with GitHub Pages
1. Create a GitHub account and a new public repository named `mikeai`.
2. Upload the contents of this folder to the repository root (not the ZIP itself).
3. In the repository, open **Settings → Pages**.
4. Choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
5. Wait for GitHub Pages to publish the site. Your URL will look like `https://YOUR-USERNAME.github.io/mikeai/`.

## Install on iPhone 14
1. Open the published HTTPS address in **Safari** (not an in-app browser).
2. Tap **Share** → **Add to Home Screen**.
3. Name it `MikeAI`, enable **Open as Web App** if shown, then tap **Add**.

## Connect a chat model
In MikeAI, tap the gear:
- Model API endpoint: your OpenAI-compatible `/v1/chat/completions` URL
- Model name: the model identifier expected by your server
- API key: optional, depending on your server

The server must allow browser CORS requests from your deployed site. For a local network server, your iPhone and server must be on the same Wi-Fi. A public HTTPS backend is more reliable when away from home.

## Next development steps
A production-ready version should add a secure backend, provider-specific media adapters, real web search/page extraction, encrypted export/import, and a tested on-device inference engine if iOS browser support and device memory permit.
