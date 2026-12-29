import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NominatimSearch } from './NominatimSearch.ts';

const petra = {
    place_id: 1,
    lat: '30.3285',
    lon: '35.4444',
    name: 'Petra',
    display_name: "Petra, Ma'an, Jordan",
    addresstype: 'historic_site',
    geojson: { type: 'Point', coordinates: [35.4444, 30.3285] },
};
const square = [
    [10, 50],
    [11, 50],
    [11, 51],
    [10, 51],
    [10, 50],
];
const request = vi.fn<(url: string) => Promise<Response>>();
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', request);
    request.mockReset();
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it('reads places with and without an outline', async () => {
    const area = { ...petra, place_id: 2, name: '', geojson: { type: 'Polygon', coordinates: [square] } };
    request.mockResolvedValue(answer([petra, area]));
    const [point, outline] = await new NominatimSearch().search('Petra');
    expect(point).toEqual({
        id: '1',
        name: 'Petra',
        detail: "historic site · Ma'an, Jordan",
        place: { lat: 30.3285, lng: 35.4444 },
        polygons: null,
    });
    expect(outline).toMatchObject({ name: 'Petra' });
    expect(outline?.polygons).toHaveLength(1);
});

it('never sends the same text twice, and waits between requests', async () => {
    request.mockImplementation(() => Promise.resolve(answer([petra])));
    const search = new NominatimSearch();
    await search.search('Petra');
    await search.search(' Petra ');
    expect(request).toHaveBeenCalledTimes(1);
    const next = search.search('Rome');
    await vi.advanceTimersByTimeAsync(900);
    expect(request).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(300);
    expect(request).toHaveBeenCalledTimes(2);
    await next;
});

it('goes on after a failure', async () => {
    request.mockResolvedValueOnce(answer({}, 503)).mockResolvedValueOnce(answer([petra]));
    const search = new NominatimSearch();
    await expect(search.search('Petra')).rejects.toThrow('503');
    const again = search.search('Petra');
    await vi.advanceTimersByTimeAsync(1200);
    await expect(again).resolves.toHaveLength(1);
});
