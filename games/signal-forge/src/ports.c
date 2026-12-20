#include "game.h"
const char *const ports[PORTS] = {
    "Lantern Sq", "Unit Seven",   "Mural Yard", "Opera St",   "Rose Clinic", "Iron Dock",
    "Book Alley", "Grid Park",    "Day Studio", "Bell Plaza", "Med School",  "Tern Ferry",
    "Fog Point",  "Quay Tech",    "Coral Key",  "Wave FM",    "Lake Mercy",  "Shell Port",
    "Capital",    "Pine Foundry", "Red Dunes",  "Wind Cave",  "Green Hills", "Cedar Pass",
    "Midori",     "Aero Island",  "Violet Bay", "Rain City",  "Jade Falls",  "Snow Line",
    "Sky Garden", "Moon Relay",   "Solar Vale", "The Spire",  "Polar Base",  "Dawn Gate"};
const char *const buildings[3] = {"Field lab", "Showroom", "Data hub"};
int site_price(int i) {
    const int fees[] = {32, 115, 420, 1000, 2500, 6500};
    return fees[i / 6] * (10 + i % 6) / 10;
}
int site_level(int i) {
    const int levels[] = {1, 4, 7, 11, 16, 22};
    return levels[i / 6];
}
int site_time(int i) {
    return (3 + i / 6) * SECS;
}
int develop(int i, int type) {
    if (g.eta) {
        message("Construction crew busy");
        return 0;
    }
    if (g.sites[i]) {
        message("Already developed");
        return 0;
    }
    if (i / 6 > region_id()) {
        message("Region still closed");
        return 0;
    }
    if (g.product[i % 6].level < site_level(i)) {
        message("Upgrade local model first");
        return 0;
    }
    if (g.cash < site_price(i)) {
        message("Need more cash");
        return 0;
    }
    g.site = i;
    g.permit = type;
    g.eta = site_time(i);
    g.cash -= site_price(i);
    sfx(S_GOOD);
    return 1;
}
