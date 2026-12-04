(() => {
    const review = document.querySelector('[data-annual-review]');
    if (!review) return;

    const links = [...review.querySelectorAll('[data-review-year]')];
    const panels = [...review.querySelectorAll('[data-review-panel]')];
    if (!panels.length) return;

    function showYear() {
        const target = document.getElementById(location.hash.slice(1));
        const targetPanel = target?.closest('[data-review-panel]');
        const panel = panels.includes(targetPanel) ? targetPanel : panels[0];

        for (const entry of panels) entry.hidden = entry !== panel;
        for (const link of links) {
            if (link.dataset.reviewYear === panel.dataset.reviewPanel) {
                link.setAttribute('aria-current', 'true');
            } else {
                link.removeAttribute('aria-current');
            }
        }

        if (targetPanel === panel && target) target.scrollIntoView();
    }

    window.addEventListener('hashchange', showYear);
    showYear();
})();
