
const $ = id => document.getElementById(id);

const store = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem("mikeai_" + key)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem("mikeai_" + key, JSON.stringify(value));
  }
};

let messages = store.get("messages", []);
let memories = store.get("memories", []);
let creations = store.get("creations", []);

let settings = store.get("settings", {
  personality: "You are MikeAI, a practical, friendly personal assistant. Be direct, honest about limitations, and explain things clearly.",
  useMemory: true
});

function saveMessages() {
  store.set("messages", messages);
}

function renderChat() {
  const host = $("chatList");
  host.innerHTML = "";

  if (!messages.length) {
    host.innerHTML =
      '<div class="empty">Hey! I’m MikeAI.<br>Ready when you are.</div>';
    return;
  }

  for (const message of messages) {
    const el = document.createElement("div");
    el.className = "bubble " + message.role;

    const who = document.createElement("span");
    who.className = "who";
    who.textContent = message.role === "user" ? "You" : "MikeAI";

    const body = document.createElement("span");
    body.textContent = message.content;

    el.append(who, body);
    host.append(el);
  }

  host.scrollTop = host.scrollHeight;
}

function renderMemory() {
  const host = $("memoryList");
  host.innerHTML = "";

  if (!memories.length) {
    host.innerHTML = '<div class="empty">No saved memories yet.</div>';
    return;
  }

  memories.forEach((memory, index) => {
    const row = document.createElement("div");
    row.className = "memory-item";

    const p = document.createElement("p");
    p.textContent = memory;

    const button = document.createElement("button");
    button.textContent = "Delete";

    button.onclick = () => {
      memories.splice(index, 1);
      store.set("memories", memories);
      renderMemory();
    };

    row.append(p, button);
    host.append(row);
  });
}

function setView(name) {
  document.querySelectorAll(".view").forEach(view => {
    view.classList.toggle("active", view.id === "view-" + name);
  });

  document.querySelectorAll(".tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.view === name);
  });
}

document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => setView(tab.dataset.view));
});

// SETTINGS

function syncSettings() {
  $("personality").value = settings.personality || "";
  $("useMemory").checked = settings.useMemory !== false;
  $("connectionState").textContent = "MikeAI Cloudflare chat connected";
}

$("settingsBtn").onclick = () => {
  syncSettings();
  $("settingsDialog").showModal();
};

$("saveSettingsBtn").onclick = () => {
  settings = {
    personality: $("personality").value.trim(),
    useMemory: $("useMemory").checked
  };

  store.set("settings", settings);
  syncSettings();
  $("settingsDialog").close();
};

$("newChatBtn").onclick = () => {
  messages = [];
  saveMessages();
  renderChat();
};

// CHAT

$("chatForm").addEventListener("submit", async event => {
  event.preventDefault();

  const prompt = $("prompt").value.trim();
  if (!prompt) return;

  $("prompt").value = "";

  messages.push({
    role: "user",
    content: prompt
  });

  saveMessages();
  renderChat();

  const status = $("connectionState");
  status.textContent = "Thinking…";

  try {
    const memoryText =
      settings.useMemory && memories.length
        ? "\n\nSaved memory:\n" + memories.map(item => "- " + item).join("\n")
        : "";

    const payload = {
      model: "cloudflare",
      messages: [
        {
          role: "system",
          content: (settings.personality || "You are MikeAI.") + memoryText
        },
        ...messages.map(message => ({
          role: message.role,
          content: message.content
        }))
      ],
      temperature: 0.7
    };

    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "HTTP " + response.status);
    }

    const answer =
      data.choices?.[0]?.message?.content ??
      data.output_text ??
      JSON.stringify(data);

    messages.push({
      role: "assistant",
      content: typeof answer === "string"
        ? answer
        : JSON.stringify(answer)
    });

  } catch (error) {
    messages.push({
      role: "assistant",
      content: "I couldn't reach the chat service: " + error.message
    });
  } finally {
    status.textContent = "MikeAI Cloudflare chat connected";
    saveMessages();
    renderChat();
  }
});

// WEB

$("searchForm").addEventListener("submit", event => {
  event.preventDefault();

  const query = $("webQuery").value.trim();
  if (!query) return;

  const url = /^https?:\/\//i.test(query)
    ? query
    : "https://duckduckgo.com/?q=" + encodeURIComponent(query);

  window.open(url, "_blank", "noopener");
});

// MEMORY

$("memoryForm").addEventListener("submit", event => {
  event.preventDefault();

  const value = $("memoryInput").value.trim();
  if (!value) return;

  memories.push(value);
  store.set("memories", memories);

  $("memoryInput").value = "";
  renderMemory();
});

// SHARED HELPERS

function showMessage(element, message) {
  element.innerHTML = "";
  element.textContent = message;
}

function addLink(parent, url, label) {
  if (!url) return;

  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = label;

  parent.append(document.createElement("br"), link);
}

function saveCreation(type, url, provider) {
  if (!url) return;

  creations.unshift({
    id: Date.now() + "-" + Math.random().toString(36).slice(2),
    type,
    url,
    provider,
    date: new Date().toISOString()
  });

  creations = creations.slice(0, 30);
  store.set("creations", creations);
  renderCreations();
}

function renderImage(parent, url, label = "Generated image") {
  parent.innerHTML = "";

  const image = document.createElement("img");
  image.src = url;
  image.alt = label;
  image.loading = "lazy";
  image.style.width = "100%";
  image.style.maxWidth = "100%";
  image.style.height = "auto";
  image.style.borderRadius = "12px";
  image.style.display = "block";

  image.onerror = () => {
    image.alt = "Image preview unavailable. Try opening the image link.";
  };

  parent.append(image);
  addLink(parent, url, "Open image ↗");
}

function renderVideo(parent, url, label = "Generated video") {
  parent.innerHTML = "";

  const video = document.createElement("video");
  video.src = url;
  video.controls = true;
  video.playsInline = true;
  video.preload = "metadata";
  video.style.width = "100%";
  video.style.maxWidth = "100%";
  video.style.borderRadius = "12px";

  parent.append(video);
  addLink(parent, url, "Open video ↗");
}

function renderCreations() {
  const host = $("creationLibrary");
  if (!host) return;

  host.innerHTML = "";

  if (!creations.length) {
    host.textContent = "Your saved creations will appear here.";
    return;
  }

  creations.forEach(item => {
    const card = document.createElement("div");
    card.style.padding = "12px 0";
    card.style.borderBottom = "1px solid var(--line)";

    const title = document.createElement("strong");
    title.textContent =
      (item.type === "video" ? "Video" : "Image") +
      " — " + (item.provider || "MikeAI");

    const date = document.createElement("p");
    date.className = "hint";
    date.textContent = new Date(item.date).toLocaleString();

    card.append(title, date);

    if (item.type === "image") {
      const image = document.createElement("img");
      image.src = item.url;
      image.alt = "Saved creation";
      image.loading = "lazy";
      image.style.width = "100%";
      image.style.borderRadius = "10px";
      card.append(image);
    } else {
      const video = document.createElement("video");
      video.src = item.url;
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.style.width = "100%";
      video.style.borderRadius = "10px";
      card.append(video);
    }

    addLink(card, item.url, "Open " + item.type + " ↗");

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "quiet-btn";
    remove.style.marginTop = "10px";
    remove.textContent = "Remove from library";

    remove.onclick = () => {
      creations = creations.filter(creation => creation.id !== item.id);
      store.set("creations", creations);
      renderCreations();
    };

    card.append(remove);
    host.append(card);
  });
}

// IMAGE GENERATION

$("generateImageBtn").onclick = async () => {
  const prompt = $("imagePrompt").value.trim();
  const result = $("imageResult");
  const button = $("generateImageBtn");

  if (!prompt) {
    showMessage(result, "Enter an image description first.");
    return;
  }

  button.disabled = true;
  button.textContent = "Generating…";
  showMessage(result, "MikeAI is creating your image. Please wait…");

  try {
    const response = await fetch("/api/image", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ prompt })
    });

    const data = await response.json();

    if (!response.ok || !data.success || !data.image) {
      throw new Error(data.error || "Image generation failed.");
    }

    $("mediaImageUrl").value = data.image;

    renderImage(result, data.image);
    saveCreation("image", data.image, "Cloudflare FLUX");

  } catch (error) {
    showMessage(result, "Image generation failed: " + error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Generate Image";
  }
};

// IMAGE UPLOAD

$("uploadImageBtn").onclick = async () => {
  const file = $("mediaFile").files[0];
  const result = $("uploadResult");
  const button = $("uploadImageBtn");

  if (!file) {
    showMessage(result, "Choose an image from your device first.");
    return;
  }

  const allowed = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/bmp"
  ];

  if (!allowed.includes(file.type)) {
    showMessage(result, "Choose a JPEG, PNG, WEBP, or BMP image.");
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    showMessage(result, "The image must be smaller than 10 MB.");
    return;
  }

  button.disabled = true;
  button.textContent = "Uploading…";
  showMessage(result, "Uploading your image…");

  try {
    const formData = new FormData();
    formData.append("image", file);

    const response = await fetch("/api/upload", {
      method: "POST",
      body: formData
    });

    const data = await response.json();

    if (!response.ok || !data.success || !data.image) {
      throw new Error(data.error || "Upload failed.");
    }

    $("mediaImageUrl").value = data.image;

    renderImage(result, data.image, "Uploaded image");
    saveCreation("image", data.image, "iPhone upload");

  } catch (error) {
    showMessage(result, "Upload failed: " + error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Upload Image";
  }
};

// VIDEO PROVIDER OPTIONS

function updateVideoOptions() {
  const provider = $("videoProvider").value;
  const resolution = $("mediaResolution");
  const current = resolution.value;

  const options = provider === "zeus"
    ? [
        ["480p", "480p"],
        ["720p", "720p"]
      ]
    : [
        ["480P", "480P"],
        ["768P", "768P"],
        ["1080P", "1080P"]
      ];

  resolution.innerHTML = "";

  options.forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    resolution.append(option);
  });

  if (options.some(option => option[0] === current)) {
    resolution.value = current;
  }

  $("generateBtn").textContent = "Generate with Zeus";
}

$("videoProvider").addEventListener("change", updateVideoOptions);

// ZEUS VIDEO GENERATION

async function generateZeus(image, prompt, resolution, duration) {
  const response = await fetch("/api/video", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      image,
      prompt,
      resolution,
      duration
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || data.message || "Zeus request failed.");
  }

  const url =
    data.data?.[0]?.url ||
    data.data?.url ||
    data.video?.url ||
    data.url ||
    data.output?.url;

  if (!url) {
    throw new Error("Zeus did not return a video URL.");
  }

  return url;
}

// MINIMAX VIDEO GENERATION

async function generateMiniMax(image, prompt, resolution, duration, result) {
  const response = await fetch("/api/minimax", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      image,
      prompt,
      resolution,
      duration
    })
  });

  const data = await response.json();

  if (!response.ok || !data.request_id) {
    throw new Error(data.error || "MiniMax could not start generation.");
  }

  const requestId = data.request_id;
  const maxAttempts = 90;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    showMessage(
      result,
      "MiniMax is generating your video…\n" +
      "Checking progress (" + attempt + "/" + maxAttempts + ")."
    );

    await new Promise(resolve => setTimeout(resolve, 5000));

    const statusResponse = await fetch(
      "/api/minimax-status?id=" + encodeURIComponent(requestId)
    );

    const statusData = await statusResponse.json();

    if (!statusResponse.ok) {
      throw new Error(statusData.error || "MiniMax status check failed.");
    }

    if (statusData.status === "FAILED") {
      throw new Error(statusData.error || "MiniMax generation failed.");
    }

    if (statusData.status === "COMPLETED") {
      if (!statusData.video) {
        throw new Error("MiniMax completed but returned no video URL.");
      }

      return statusData.video;
    }
  }

  throw new Error(
    "Generation is taking longer than expected. Your request may still be processing. Try again later."
  );
}

// MAIN VIDEO GENERATION BUTTON

$("generateBtn").onclick = async () => {
  const image = $("mediaImageUrl").value.trim();
  const prompt = $("mediaPrompt").value.trim();
  const provider = $("videoProvider").value;
  const resolution = $("mediaResolution").value;
  const duration = Number($("mediaDuration").value);

  const result = $("mediaResult");
  const button = $("generateBtn");

  if (!image) {
    showMessage(result, "Upload an image or enter a public image URL first.");
    return;
  }

  if (!/^https:\/\//i.test(image)) {
    showMessage(result, "Please use a publicly accessible HTTPS image URL.");
    return;
  }

  if (!prompt) {
    showMessage(result, "Describe what should happen in your video first.");
    return;
  }

  button.disabled = true;
  button.textContent = "Generating…";

  showMessage(result, "Preparing your video request…");

  try {
    let videoUrl;

    if (provider === "minimax") {
      videoUrl = await generateMiniMax(
        image,
        prompt,
        resolution.toUpperCase(),
        duration,
        result
      );
    } else {
      videoUrl = await generateZeus(
        image,
        prompt,
        resolution.toLowerCase(),
        duration
      );
    }

    renderVideo(result, videoUrl);
    saveCreation(
      "video",
      videoUrl,
      "Zeus 1.0"
    );

  } catch (error) {
    showMessage(result, "Video generation failed: " + error.message);
  } finally {
    button.disabled = false;
    button.textContent =
      provider === "minimax"
        ? "Generate with MiniMax"
        : "Generate with Zeus";
  }
};

// SERVICE WORKER

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

// INITIALIZE

async function loadServiceStatus() {
  try {
    const response = await fetch("/api/status", { cache: "no-store" });
    if (!response.ok) throw new Error("Status unavailable");
    const status = await response.json();

    $("chatForm").querySelector('button[type="submit"]').disabled = !status.chatEnabled;
    $("generateImageBtn").disabled = !status.imageEnabled;
    $("generateBtn").disabled = !status.videoEnabled;

    if (!status.chatEnabled) $("connectionState").textContent = "Chat temporarily disabled";
    else $("connectionState").textContent = "MikeAI Cloudflare chat ready";

    if (!status.imageEnabled) showMessage($("imageResult"), "Image generation is temporarily disabled.");
    if (!status.videoEnabled) showMessage($("mediaResult"), "Video generation is temporarily disabled.");
  } catch {
    $("connectionState").textContent = "Could not check service status";
  }
}

updateVideoOptions();
renderChat();
renderMemory();
renderCreations();
syncSettings();
loadServiceStatus();
