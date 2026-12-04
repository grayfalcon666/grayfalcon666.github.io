(() => {
    const hub = document.querySelector('[data-hub-map]');
    if (!hub) return;

    const viewport = hub.querySelector('[data-map-viewport]');
    const world = hub.querySelector('[data-map-world]');
    const canvas = hub.querySelector('[data-map-canvas]');
    const context = canvas.getContext('2d');
    const toolbar = hub.querySelector('.hub-map-toolbar');
    const controls = toolbar.querySelector('.hub-map-controls');
    const zoomOut = controls.querySelector('[data-map-action="out"]');
    const zoomIn = controls.querySelector('[data-map-action="in"]');
    const zoomLabel = controls.querySelector('[data-map-scale]');
    const links = [...world.querySelectorAll('[data-map-place]')];
    const pins = links.map((link) => ({
        id: link.dataset.mapPlace,
        x: Number(link.dataset.mapX) / 100,
        y: Number(link.dataset.mapY) / 100,
        color: getComputedStyle(link).getPropertyValue('--pin').trim(),
    }));

    const minZoom = 0.8;
    const maxZoom = 2.4;
    const zoomStep = 1.2;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;
    let drag;
    let highlighted;

    function renderView() {
        const overscan = Math.max(0, (scale - 1) / 2) + 0.12;
        const limitX = viewport.clientWidth * overscan;
        const limitY = viewport.clientHeight * overscan;
        offsetX = clamp(offsetX, -limitX, limitX);
        offsetY = clamp(offsetY, -limitY, limitY);
        world.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
        zoomLabel.textContent = `${Math.round(scale * 100)}%`;
        zoomOut.disabled = scale === minZoom;
        zoomIn.disabled = scale === maxZoom;
    }

    function zoom(next, x = 0, y = 0) {
        const newScale = clamp(next, minZoom, maxZoom);
        const factor = newScale / scale;
        offsetX = x - (x - offsetX) * factor;
        offsetY = y - (y - offsetY) * factor;
        scale = newScale;
        renderView();
    }

    function resetView() {
        scale = 1;
        offsetX = 0;
        offsetY = 0;
        renderView();
    }

    function drawMap() {
        const width = viewport.clientWidth;
        const height = viewport.clientHeight;
        if (!context || !width || !height) return;

        const dpr = Math.min((window.devicePixelRatio || 1) * 1.5, 3);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        context.setTransform(dpr, 0, 0, dpr, 0, 0);

        const centerX = width * 0.5;
        const centerY = height * 0.49;
        const radius = Math.min(width, height);
        let randomState = 2313;
        function random() {
            randomState = (randomState * 16807) % 2147483647;
            return (randomState - 1) / 2147483646;
        }

        const starCount = clamp(Math.round(width * height / 1750), 36, 115);
        for (let i = 0; i < starCount; i += 1) {
            const x = random() * width;
            const y = random() * height;
            const light = random();
            context.fillStyle = `rgba(190, 219, 255, ${0.14 + light * 0.52})`;
            context.beginPath();
            context.arc(x, y, light > 0.95 ? 1.5 : 0.6, 0, Math.PI * 2);
            context.fill();
        }

        context.lineWidth = 1;
        context.strokeStyle = 'rgba(137, 176, 231, 0.17)';
        for (const size of [0.17, 0.25, 0.34, 0.44]) {
            context.beginPath();
            context.ellipse(centerX, centerY, size * Math.min(width * 0.75, radius * 1.8), radius * size, -0.12, 0, Math.PI * 2);
            context.stroke();
        }

        context.setLineDash([3, 6]);
        for (const pin of pins) {
            const x = pin.x * width;
            const y = pin.y * height;
            const dx = x - centerX;
            const dy = y - centerY;
            context.globalAlpha = pin.id === highlighted ? 0.95 : 0.54;
            context.strokeStyle = pin.color;
            context.beginPath();
            context.moveTo(centerX, centerY);
            context.quadraticCurveTo(centerX + dx * 0.46 - dy * 0.25, centerY + dy * 0.46 + dx * 0.13, x, y);
            context.stroke();
        }
        context.globalAlpha = 1;
        context.setLineDash([]);
    }

    function highlight(id) {
        if (highlighted === id) return;
        highlighted = id;
        drawMap();
    }

    for (const link of links) {
        link.addEventListener('pointerenter', () => highlight(link.dataset.mapPlace));
        link.addEventListener('pointerleave', () => highlight(document.activeElement?.dataset.mapPlace));
        link.addEventListener('focus', () => {
            highlight(link.dataset.mapPlace);
            const area = viewport.getBoundingClientRect();
            const pin = link.getBoundingClientRect();
            if (pin.left < area.left || pin.right > area.right || pin.top < area.top || pin.bottom > area.bottom) {
                offsetX += area.left + area.width / 2 - (pin.left + pin.width / 2);
                offsetY += area.top + area.height / 2 - (pin.top + pin.height / 2);
                renderView();
            }
        });
        link.addEventListener('blur', () => highlight());
    }

    viewport.addEventListener('pointerdown', (event) => {
        if (drag || !event.isPrimary || event.button !== 0 || event.target.closest('a')) return;
        drag = { id: event.pointerId, x: event.clientX - offsetX, y: event.clientY - offsetY };
        viewport.setPointerCapture(event.pointerId);
        viewport.dataset.dragging = '';
    });

    viewport.addEventListener('pointermove', (event) => {
        if (drag?.id !== event.pointerId) return;
        offsetX = event.clientX - drag.x;
        offsetY = event.clientY - drag.y;
        renderView();
    });

    viewport.addEventListener('lostpointercapture', (event) => {
        if (drag?.id !== event.pointerId) return;
        drag = undefined;
        delete viewport.dataset.dragging;
    });

    viewport.addEventListener('wheel', (event) => {
        if ((!event.ctrlKey && !event.metaKey) || !event.deltaY) return;
        event.preventDefault();
        const rect = viewport.getBoundingClientRect();
        const x = event.clientX - rect.left - rect.width / 2;
        const y = event.clientY - rect.top - rect.height / 2;
        zoom(event.deltaY < 0 ? scale * zoomStep : scale / zoomStep, x, y);
    }, { passive: false });

    viewport.addEventListener('keydown', (event) => {
        if (event.target !== viewport || event.ctrlKey || event.metaKey || event.altKey) return;
        const step = 36;
        switch (event.key) {
            case 'ArrowLeft': offsetX += step; break;
            case 'ArrowRight': offsetX -= step; break;
            case 'ArrowUp': offsetY += step; break;
            case 'ArrowDown': offsetY -= step; break;
            case '+':
            case '=': zoom(scale * zoomStep); break;
            case '-': zoom(scale / zoomStep); break;
            case '0': resetView(); break;
            default: return;
        }
        event.preventDefault();
        renderView();
    });

    zoomOut.addEventListener('click', () => zoom(scale / zoomStep));
    zoomIn.addEventListener('click', () => zoom(scale * zoomStep));
    controls.querySelector('[data-map-action="reset"]').addEventListener('click', resetView);

    toolbar.hidden = false;
    viewport.dataset.interactive = '';
    const resize = new ResizeObserver(() => {
        drawMap();
        renderView();
    });
    resize.observe(viewport);
    renderView();
})();
