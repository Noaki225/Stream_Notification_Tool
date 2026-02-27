// Consolidated Background Worker to avoid Module Import issues

// --- Twitch API Class ---
class TwitchApi {
    constructor(clientId, accessToken) {
        this.clientId = clientId;
        this.accessToken = accessToken;
        this.baseUrl = 'https://api.twitch.tv/helix';
    }

    async getHeaders() {
        return {
            'Client-ID': this.clientId,
            'Authorization': `Bearer ${this.accessToken}`
        };
    }

    async getMe() {
        const response = await fetch(`${this.baseUrl}/users`, {
            headers: await this.getHeaders()
        });
        if (!response.ok) throw new Error('Twitch API Error: ' + response.statusText);
        const data = await response.json();
        return data.data[0];
    }

    async getFollowedStreams(userId) {
        if (!userId) {
            const me = await this.getMe();
            userId = me.id;
        }

        const response = await fetch(`${this.baseUrl}/streams/followed?user_id=${userId}`, {
            headers: await this.getHeaders()
        });

        if (response.status === 401) {
            throw new Error('Unauthorized');
        }

        if (!response.ok) throw new Error('Twitch API Error: ' + response.statusText);
        const data = await response.json();
        return data.data;
    }

    async getUsers(userIds) {
        if (!userIds || userIds.length === 0) return [];

        // Twitch allows looking up to 100 IDs at once.
        // We'll assuming < 100 for now or splice if needed, keeping it simple.
        const queryString = userIds.map(id => `id=${id}`).join('&');
        const response = await fetch(`${this.baseUrl}/users?${queryString}`, {
            headers: await this.getHeaders()
        });

        if (!response.ok) throw new Error('Twitch API Error: ' + response.statusText);
        const result = await response.json();
        return result.data; // Array of user objects
    }
}

// --- YouTube API Class ---
class YoutubeApi {
    constructor(apiKey) {
        this.apiKey = apiKey;
    }

    async checkChannelLiveScr(channelId) {
        try {
            const response = await fetch(`https://www.youtube.com/channel/${channelId}/live`, {
                cache: 'no-store',
                headers: {
                    'Accept-Language': 'en-US'
                }
            });

            const text = await response.text();
            const isLive = text.includes('"isLive":true');
            const isUpcoming = text.includes('"upcomingEventData"') || text.includes('"scheduledStartTime"');

            if (isLive && !isUpcoming) {
                const titleMatch = text.match(/"title":{"runs":\[{"text":"(.*?)"}\]/);
                const viewerMatch = text.match(/"viewCountText":{"runs":\[{"text":"(.*?)"/);

                const viewers = viewerMatch ? viewerMatch[1] : 'Live'; // Default to 'Live' if count parsing fails

                return {
                    isLive: true,
                    title: titleMatch ? titleMatch[1] : 'Live Stream',
                    viewers: viewers,
                    url: `https://www.youtube.com/channel/${channelId}/live`
                };
            }

            return { isLive: false };

        } catch (e) {
            console.error('YouTube Scraping Error:', e);
            return { isLive: false, error: e };
        }
    }

    async getLiveDetailsApi(channelId) {
        if (!this.apiKey) return null;
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&eventType=live&type=video&key=${this.apiKey}`;
        const res = await fetch(url);
        const data = await res.json();
        if (data.items && data.items.length > 0) {
            const item = data.items[0];
            return {
                isLive: true,
                title: item.snippet.title,
                thumbnail: item.snippet.thumbnails.medium.url,
                url: `https://www.youtube.com/watch?v=${item.id.videoId}`
            };
        }
        return { isLive: false };
    }
}

// --- Main Worker Logic ---
chrome.runtime.onInstalled.addListener(() => {
    console.log('Stream Notification Tool installed.');
    chrome.alarms.create('checkStreams', { periodInMinutes: 5 });
    checkStreams();
});

chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'checkStreams') {
        checkStreams();
    }
});

async function checkStreams() {
    console.log('Checking streams...');
    const data = await chrome.storage.local.get(['twitchClientId', 'twitchToken', 'youtubeApiKey', 'youtubeChannels']);

    const streams = [];

    // 1. Check Twitch
    if (data.twitchClientId && data.twitchToken) {
        try {
            const twitch = new TwitchApi(data.twitchClientId, data.twitchToken);
            const followedStreams = await twitch.getFollowedStreams();

            // Fetch user info for icons
            let userIcons = {};
            if (followedStreams.length > 0) {
                const userIds = followedStreams.map(s => s.user_id);
                const users = await twitch.getUsers(userIds);
                users.forEach(u => {
                    userIcons[u.id] = u.profile_image_url;
                });
            }

            followedStreams.forEach(s => {
                streams.push({
                    platform: 'twitch',
                    id: s.id,
                    user_name: s.user_name,
                    title: s.title,
                    game_name: s.game_name,
                    viewer_count: s.viewer_count,
                    started_at: s.started_at,
                    url: `https://www.twitch.tv/${s.user_login}`,
                    icon_url: userIcons[s.user_id] || null
                });
            });
        } catch (e) {
            console.error('Twitch Check Error:', e);
        }
    }

    // 2. Check YouTube
    if (data.youtubeChannels && data.youtubeChannels.length > 0) {
        const youtube = new YoutubeApi(data.youtubeApiKey);

        const promises = data.youtubeChannels.map(async (channel) => {
            const result = await youtube.checkChannelLiveScr(channel.id);
            if (result.isLive) {
                streams.push({
                    platform: 'youtube',
                    id: channel.id,
                    user_name: channel.name,
                    title: result.title,
                    game_name: 'YouTube Live',
                    viewer_count: result.viewers,
                    started_at: null,
                    url: result.url,
                    icon_url: channel.icon || null // Use stored icon
                });
            }
        });

        await Promise.allSettled(promises);
    }

    console.log('Streams found:', streams.length);

    await chrome.storage.local.set({
        liveStreams: streams,
        lastUpdated: Date.now()
    });

    updateBadge(streams.length);
}

function updateBadge(count) {
    if (count > 0) {
        chrome.action.setBadgeText({ text: count.toString() });
        chrome.action.setBadgeBackgroundColor({ color: '#FE0000' });
    } else {
        chrome.action.setBadgeText({ text: '' });
    }
}
