let example: HTMLCanvasElement | null = null;

/** A simple picture for trying out effects as long as there is no real one. */
export function exampleSource(): HTMLCanvasElement {
    if (example) return example;
    example = document.createElement('canvas');
    const { width, height } = Object.assign(example, { width: 1200, height: 800 });
    const context = example.getContext('2d');
    if (!context) return example;
    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#2f6fb8');
    sky.addColorStop(1, '#f6c98f');
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);
    const shape = (color: string, draw: () => void) => {
        context.fillStyle = color;
        context.beginPath();
        draw();
        context.fill();
    };
    const polygon = (...points: [number, number][]) => points.forEach(([x, y]) => context.lineTo(x, y));
    shape('#ffe58a', () => context.arc(930, 190, 85, 0, 7));
    shape('#5b6f95', () => polygon([0, 620], [260, 260], [470, 520], [660, 330], [1000, 700], [0, 700]));
    shape('#f3f6fb', () => polygon([260, 260], [186, 362], [246, 344], [288, 372], [343, 363]));
    shape('#4c8a45', () => context.ellipse(600, 860, 900, 260, 0, 0, 7));
    shape('#c8503c', () => context.fillRect(520, 470, 230, 170));
    shape('#6b2f2a', () => polygon([490, 475], [635, 350], [780, 475]));
    shape('#ffe9b0', () => context.fillRect(555, 510, 55, 55));
    shape('#5a3524', () => context.fillRect(655, 540, 55, 100));
    shape('#70452c', () => context.fillRect(268, 560, 32, 120));
    shape('#2f6b3a', () => context.arc(284, 500, 92, 0, 7));
    return example;
}
