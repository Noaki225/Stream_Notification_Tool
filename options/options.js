// Options JavaScript

// Elements
const twitchClientIdInput = document.getElementById('twitchClientId');
const twitchLoginBtn = document.getElementById('twitchLoginBtn');
const twitchLogoutBtn = document.getElementById('twitchLogoutBtn');
const twitchStatus = document.getElementById('twitchStatus');
const saveTwitchConfigBtn = document.getElementById('saveTwitchConfig');

const youtubeApiKeyInput = document.getElementById('youtubeApiKey');
const saveYoutubeConfigBtn = document.getElementById('saveYoutubeConfig');
const newChannelIdInput = document.getElementById('newChannelId');
const addChannelBtn = document.getElementById('addChannelBtn');
const channelList = document.getElementById('channelList');

// State
let twitchToken = null;
let twitchClientId = '';
let youtubeApiKey = '';
let youtubeChannels = []; // Array of { id: '...', name: '...' }

// Initialization
document.addEventListener('DOMContentLoaded', restoreOptions);

async function restoreOptions() {
    const data = await chrome.storage.local.get(['twitchClientId', 'twitchToken', 'youtubeApiKey', 'youtubeChannels']);

    if (data.twitchClientId) {
        twitchClientId = data.twitchClientId;
        twitchClientIdInput.value = twitchClientId;
    }

    // Show Redirect URI
    const redirectUri = chrome.identity.getRedirectURL();
    document.getElementById('redirectUriDisplay').value = redirectUri;

    if (data.twitchToken) {
        twitchToken = data.twitchToken;
        updateTwitchUI(true);
    } else {
        updateTwitchUI(false);
    }

    if (data.youtubeApiKey) {
        youtubeApiKey = data.youtubeApiKey;
        youtubeApiKeyInput.value = youtubeApiKey;
    }

    if (data.youtubeChannels) {
        youtubeChannels = data.youtubeChannels;
        renderChannelList();
    }
}

// Twitch Handlers
saveTwitchConfigBtn.addEventListener('click', () => {
    const val = twitchClientIdInput.value.trim();
    if (val) {
        chrome.storage.local.set({ twitchClientId: val }, () => {
            twitchClientId = val;
            alert('Twitch Client ID saved.');
        });
    }
});

twitchLoginBtn.addEventListener('click', () => {
    if (!twitchClientId) {
        alert('先にTwitch Client IDを設定してください。');
        return;
    }

    const redirectUri = chrome.identity.getRedirectURL();
    // Twitch OAuth URL
    const authUrl = `https://id.twitch.tv/oauth2/authorize?client_id=${twitchClientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=user:read:follows`;

    chrome.identity.launchWebAuthFlow({
        url: authUrl,
        interactive: true
    }, (redirectUrl) => {
        if (chrome.runtime.lastError) {
            console.error(chrome.runtime.lastError);
            alert('ログインに失敗しました: ' + chrome.runtime.lastError.message);
            return;
        }

        // Parse token from URL fragment
        const url = new URL(redirectUrl);
        const params = new URLSearchParams(url.hash.substring(1)); // Remove '#'
        const accessToken = params.get('access_token');

        if (accessToken) {
            chrome.storage.local.set({ twitchToken: accessToken }, () => {
                twitchToken = accessToken;
                updateTwitchUI(true);
                alert('Twitchログイン成功！');
            });
        } else {
            alert('アクセストークンを取得できませんでした。');
        }
    });
});

twitchLogoutBtn.addEventListener('click', () => {
    chrome.storage.local.remove('twitchToken', () => {
        twitchToken = null;
        updateTwitchUI(false);
    });
});

function updateTwitchUI(isLoggedIn) {
    if (isLoggedIn) {
        twitchStatus.textContent = '接続済み';
        twitchStatus.className = 'status connected';
        twitchLoginBtn.classList.add('hidden');
        twitchLogoutBtn.classList.remove('hidden');
    } else {
        twitchStatus.textContent = '未接続';
        twitchStatus.className = 'status disconnected';
        twitchLoginBtn.classList.remove('hidden');
        twitchLogoutBtn.classList.add('hidden');
    }
}

// YouTube Handlers
saveYoutubeConfigBtn.addEventListener('click', () => {
    const val = youtubeApiKeyInput.value.trim();
    if (val) {
        chrome.storage.local.set({ youtubeApiKey: val }, () => {
            youtubeApiKey = val;
            alert('YouTube API Key saved.');
        });
    }
});

addChannelBtn.addEventListener('click', async () => {
    const input = newChannelIdInput.value.trim();
    if (!input) return;

    if (!youtubeApiKey) {
        alert('先にYouTube API Keyを設定してください。');
        return;
    }

    // Resolve channel ID if handle provided, or verify ID
    // Note: For simplicity in this step, we will assume direct ID input or implement a simple check later.
    // Ideally, we should fetch channel details here to verify and get the channel name.
    // For now, we will add it directly as an ID. 
    // TODO: Add logic to fetch channel name from API.

    const channelData = { id: input, name: input }; // Placeholder name

    // Basic API check to get real title (if key exists)
    try {
        const url = `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${input}&key=${youtubeApiKey}`;
        const res = await fetch(url);
        const data = await res.json();
        if (data.items && data.items.length > 0) {
            channelData.name = data.items[0].snippet.title;
            channelData.id = data.items[0].id; // Ensure consistent ID
            channelData.icon = data.items[0].snippet.thumbnails.default.url;
        } else if (input.startsWith('@')) {
            // Handle lookup not implemented fully yet without "forHandle" parameter which needs part=id
            // For now, warn user or improved lookup needed
            const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&q=${input}&key=${youtubeApiKey}`;
            const sRes = await fetch(searchUrl);
            const sData = await sRes.json();
            if (sData.items && sData.items.length > 0) {
                channelData.name = sData.items[0].snippet.title;
                channelData.id = sData.items[0].snippet.channelId;
                channelData.icon = sData.items[0].snippet.thumbnails.default.url;
            } else {
                alert('チャンネルが見つかりませんでした。正しいIDを入力してください。');
                return;
            }
        }
    } catch (e) {
        console.error('Failed to verify channel', e);
        // Proceed with input value if offline or error, but warn
    }

    // Avoid duplicates
    if (youtubeChannels.some(c => c.id === channelData.id)) {
        alert('既に登録されています。');
        return;
    }

    youtubeChannels.push(channelData);
    chrome.storage.local.set({ youtubeChannels }, () => {
        newChannelIdInput.value = '';
        renderChannelList();
    });
});

function removeChannel(index) {
    youtubeChannels.splice(index, 1);
    chrome.storage.local.set({ youtubeChannels }, renderChannelList);
}

function renderChannelList() {
    channelList.innerHTML = '';
    youtubeChannels.forEach((channel, index) => {
        const li = document.createElement('li');
        li.textContent = `${channel.name} (${channel.id})`;

        const delBtn = document.createElement('button');
        delBtn.textContent = '削除';
        delBtn.className = 'danger';
        delBtn.onclick = () => removeChannel(index);

        li.appendChild(delBtn);
        channelList.appendChild(li);
    });
}
