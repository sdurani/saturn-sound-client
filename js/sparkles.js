// Little stars that trail the mouse and pop when something lands in the bag.
// Touch screens get no trail, and people who turn motion off get neither.
(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const colors = ['#f0a93a', '#e5709e', '#8b7cf0', '#ffe08a'];
    let lastTrail = 0;

    function addSparkle(x, y, size)
    {
        const sparkle = document.createElement('span');
        sparkle.className = 'sparkle';
        sparkle.setAttribute('aria-hidden', 'true');
        sparkle.style.left = `${x}px`;
        sparkle.style.top = `${y}px`;
        sparkle.style.width = sparkle.style.height = `${size}px`;
        sparkle.style.background = colors[Math.floor(Math.random() * colors.length)];
        sparkle.addEventListener('animationend', () => sparkle.remove());
        document.body.append(sparkle);
    }

    document.addEventListener('pointermove', event => {
        const now = performance.now();
        if (event.pointerType !== 'mouse' || calm.matches || now - lastTrail < 60) return;

        lastTrail = now;
        const scatter = () => 6 + Math.random() * 10;
        addSparkle(event.clientX + scatter(), event.clientY + scatter(), 10 + Math.random() * 10);
    });

    window.sparkleBurst = element => {
        if (calm.matches || !element.isConnected) return;

        const box = element.getBoundingClientRect();
        for (let i = 0; i < 10; i++)
        {
            const angle = (Math.PI * 2 * i) / 10;
            const reach = box.height / 2 + 10 + Math.random() * 14;
            addSparkle(box.left + box.width / 2 + Math.cos(angle) * reach,
                box.top + box.height / 2 + Math.sin(angle) * reach, 9 + Math.random() * 8);
        }
    };
})();
