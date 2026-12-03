# MikeAI

MikeAI is a mobile-first Progressive Web App hosted on Cloudflare Pages.

## Current architecture

- Front end: `index.html`, `app.js`, and `styles.css`
- Chat: Cloudflare Workers AI through `functions/api/chat.js`
- Image generation: Cloudflare FLUX.1 Schnell through `functions/api/image.js`
- Uploads and generated image storage: Cloudflare R2 through `functions/api/upload.js`
- Image-to-video: Zeus 1.0 through API18 at `functions/api/video.js`
- Service status: `functions/api/status.js`
- Shared API validation and optional rate limiting: `functions/api/_shared/guards.js`

The app's chat, memories, and creation index are stored in the browser on the current device. Video results currently remain at the provider's returned URL; they are not automatically copied into R2.

## Required Cloudflare configuration

Configure these as Pages environment variables/secrets (not in front-end code):

- `CF_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`
- `API18_KEY`
- `R2_PUBLIC_URL`

Bind the R2 bucket as `MEDIA_BUCKET`.

Keep API tokens and provider keys as secrets. Never commit their values to GitHub.

## Emergency switches

The following variables can be set to the literal string `false` to turn off the corresponding server endpoint:

- `CHAT_ENABLED=false`
- `IMAGE_GENERATION_ENABLED=false`
- `VIDEO_GENERATION_ENABLED=false`

If a switch is not set, that feature remains enabled. The status endpoint at `/api/status` reports feature availability without exposing secrets.

fal.ai / MiniMax is intentionally disabled unless `FAL_VIDEO_ENABLED=true` is explicitly set. Do not enable it until its current content policy and billing are reviewed for the intended use.

## Usage protection

The API validates request sizes and fields before sending requests to paid or quota-limited providers. Chat output is capped at 1,200 tokens. The front end prevents normal repeated clicks while a request is running.

Optional Cloudflare Rate Limiting bindings are supported by the API code:

- `CHAT_LIMITER`
- `IMAGE_LIMITER`
- `UPLOAD_LIMITER`
- `VIDEO_LIMITER`

Each binding must expose Cloudflare's `limit({ key })` method. When configured, the API uses the visitor IP as the rate-limit key. Without these bindings, the optional code does not enforce a per-IP rate limit.

**Important:** MikeAI is currently a public site with no user login. Request validation and emergency switches are not a substitute for rate limiting or authentication. Before relying on the public deployment, configure Cloudflare dashboard rate-limiting rules for at least `/api/chat`, `/api/image`, `/api/upload`, and `/api/video`. Choose limits that match your usage budget. Check the rules after deployment; no dashboard rules are created by this repository.

## Deployment

The project is deployed through Cloudflare Pages and connected to the GitHub repository. Commits to the configured production branch may trigger an automatic deployment. Check the Cloudflare Pages deployment status after each batch of commits.

After front-end changes, the service worker cache version is incremented so iPhone clients can receive updated files. If an installed PWA still shows an old version, close and reopen it or refresh the site in Safari.

## Cost and testing notes

- Loading the app and checking `/api/status` do not call an AI model.
- Uploading an image to R2 does not call an AI model, but it uses R2 storage and operations.
- Chat and image generation call Cloudflare Workers AI and may consume the account's AI allowance.
- Video generation sends a paid request to API18.
- No generation tests are performed as part of repository code changes. Test generation manually only when you are ready and understand the provider charge.

## Known limitations / next work

- No user login or account-level usage quotas yet.
- Dashboard rate limiting still needs to be configured by the account owner.
- Video outputs are not yet copied into R2.
- SaladCloud / Wan video generation is still research-only; no GPU deployment or credits have been purchased.
