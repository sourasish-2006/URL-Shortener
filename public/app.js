document.getElementById('urlForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const urlInput = document.getElementById('longUrl').value.trim();
    const customAliasInput = document.getElementById('customAlias').value.trim();
    const expiresInDaysInput = document.getElementById('expiresInDays').value.trim();
    const resultDiv = document.getElementById('result');
    const resultMeta = document.getElementById('resultMeta');
    const shortLink = document.getElementById('shortLink');
    const errorDiv = document.getElementById('error');
    const copyBtn = document.getElementById('copyBtn');

    resultDiv.style.display = 'none';
    errorDiv.style.display = 'none';
    copyBtn.textContent = 'Copy';

    const payload = { url: urlInput };
    if (customAliasInput) {
        payload.customAlias = customAliasInput;
    }
    if (expiresInDaysInput) {
        payload.expiresInDays = Number(expiresInDaysInput);
    }

    try {
        const response = await fetch('/url', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (response.ok) {
            const fullUrl = `${window.location.origin}/${data.id}`;
            shortLink.href = fullUrl;
            shortLink.textContent = fullUrl;
            resultMeta.textContent = data.expiresAt
                ? `Expires: ${new Date(data.expiresAt).toLocaleString()}`
                : 'Expires: Never';
            resultDiv.style.display = 'block';
        } else {
            errorDiv.textContent = data.error || 'Something went wrong';
            errorDiv.style.display = 'block';
        }
    } catch {
        errorDiv.textContent = 'Failed to connect to the server.';
        errorDiv.style.display = 'block';
    }
});

document.getElementById('copyBtn').addEventListener('click', async () => {
    const shortLink = document.getElementById('shortLink');
    const copyBtn = document.getElementById('copyBtn');
    try {
        await navigator.clipboard.writeText(shortLink.href);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => {
            copyBtn.textContent = 'Copy';
        }, 1500);
    } catch {
        copyBtn.textContent = 'Copy failed';
    }
});

document.getElementById('analyticsForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const rawInput = document.getElementById('analyticsId').value.trim();
    const analyticsError = document.getElementById('analyticsError');
    const analyticsResult = document.getElementById('analyticsResult');

    analyticsError.style.display = 'none';
    analyticsResult.style.display = 'none';

    let id = rawInput;
    try {
        const parsed = new URL(rawInput);
        id = parsed.pathname.split('/').filter(Boolean).pop() || '';
    } catch {
        id = rawInput.replace(/^\/+|\/+$/g, '');
    }

    if (!id) {
        analyticsError.textContent = 'Please enter a valid short ID.';
        analyticsError.style.display = 'block';
        return;
    }

    try {
        const response = await fetch(`/url/analytics/${encodeURIComponent(id)}`);
        const data = await response.json();

        if (response.ok) {
            document.getElementById('statId').textContent = data.shortId;
            document.getElementById('statUrl').textContent = data.redirectURL;
            document.getElementById('statClicks').textContent = String(data.totalClicks);
            document.getElementById('statCreated').textContent = data.createdAt
                ? new Date(data.createdAt).toLocaleString()
                : 'Unknown';
            document.getElementById('statExpires').textContent = data.expiresAt
                ? new Date(data.expiresAt).toLocaleString()
                : 'Never';
            analyticsResult.style.display = 'block';
        } else {
            analyticsError.textContent = data.error || 'Could not load analytics.';
            analyticsError.style.display = 'block';
        }
    } catch {
        analyticsError.textContent = 'Failed to connect to the server.';
        analyticsError.style.display = 'block';
    }
});
