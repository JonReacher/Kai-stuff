#pragma once
#include "vehicles.h"
struct Yard : World {
    vector<std::unique_ptr<Vehicle>> cars;
    void fill(int x, int y, int z, int w, int h, int l, Byte m) {
        for (int b = y; b < y + h; b++)
            for (int c = z; c < z + l; c++)
                for (int a = x; a < x + w; a++)
                    grid.put({a, b, c}, m, false);
    }
    Vehicle *vehicle(int id, V p, float yaw = 0) {
        cars.emplace_back(new Vehicle(*this, id, p, yaw));
        return cars.back().get();
    }
    Body *prop(V p, Kind k) {
        if (k == BARREL)
            return add(p + up * 2.5f,
                       {{{}, {3, 5, 3}, Red},
                        {{0, 1.45, 0}, {3.15, .4, 3.15}, Cream},
                        {{0, -1.45, 0}, {3.15, .4, 3.15}, Ink}},
                       69, k);
        float size = k == CARGO ? 7 : 4;
        vector<Box> boxes{{{}, {size, size, size}, Byte(k == CARGO ? Blue : Wood)}};
        for (float s : {-1.f, 1.f}) {
            boxes.push_back(
                {{0, s * size * .4f, 0}, {size + .16f, .64f, size + .16f}, Byte(k == CARGO ? Gold : Oak)});
            boxes.push_back({{s * size * .37f, 0, 0}, {.5f, size + .15f, size + .24f}, Iron});
        }
        if (k == CARGO) {
            for (float x : {-3.f, 0.f, 3.f})
                boxes.push_back({{x, -4.15f, 0}, {.64f, 1.4f, 7}, Oak});
        }
        return add(p + up * (size * .5f + (k == CARGO ? 1.4f : .1f)), boxes, k == CARGO ? 850 : 52, k);
    }
    void tree(int x, int z, int h = 22) {
        fill(x, G, z, 2, h - 1, 2, Oak);
        for (int a = 0; a < 4; a++) {
            int r = 6 - a;
            fill(x - r, G + h - 12 + a * 4, z - r, 2 * r + 2, 4, 2 * r + 2, a % 2 ? Moss : Pine);
            fill(x - r + 2, G + h - 13 + a * 4, z - r - 1, 2 * r - 2, 5, 2 * r + 4, a % 2 ? Moss : Pine);
        }
    }
    void lamp(int x, int z) {
        fill(x, G, z, 1, 19, 1, Iron);
        fill(x - 3, G + 18, z, 4, 1, 1, Steel);
        fill(x - 4, G + 17, z, 3, 1, 2, Light);
        fill(x - 1, G, z - 1, 3, 3, 3, Gold);
    }
    void container(int x, int z, Byte m, int y = G) {
        fill(x, y, z, 12, 11, 25, m);
        fill(x + 1, y + 1, z + 1, 10, 9, 24, Air);
        for (int a = 1; a < 24; a += 3)
            for (int b : {-1, 12})
                fill(x + b, y, z + a, 1, 11, 1, m);
        for (int a : {0, 11})
            fill(x + a, y, z + 24, 1, 11, 1, Iron);
        fill(x, y, z + 24, 12, 1, 1, Steel);
        fill(x, y + 10, z + 24, 12, 1, 1, Steel);
        fill(x + 1, y + 1, z + 24, 5, 9, 1, m);
        fill(x + 3, y + 1, z + 25, 1, 9, 1, White);
    }
    void desk(int x, int y, int z) {
        for (int i : {0, 8})
            for (int j : {0, 3})
                fill(x + i, y, z + j, 1, 3, 1, Oak);
        fill(x, y + 3, z, 9, 1, 4, Wood);
        fill(x + 4, y + 4, z + 1, 1, 1, 1, Steel);
        fill(x + 2, y + 5, z + 1, 5, 3, 1, Ink);
        fill(x + 3, y + 6, z + 2, 3, 1, 1, Blue);
        fill(x + 3, y, z + 5, 3, 2, 3, Slate);
        fill(x + 3, y + 2, z + 7, 3, 3, 1, Teal);
    }
    void stairs(int x, int y, int z, int h) {
        for (int i = 0; i < h; i++)
            fill(x, y, z - i, 7, i + 1, 1, Wood);
    }
    // A full floor with windows, skirting, cornice, partition and stair void.
    void floorPlan(int x, int y, int z, int w, int l, Byte m, bool upper, bool more) {
        int f = z + l - 1;
        fill(x, y, z, w, 16, l, m);
        fill(x + 1, y, z + 1, w - 2, 16, l - 2, Air);
        fill(x - 1, y + 14, z - 1, w + 2, 2, l + 2, White);
        fill(x, y + 14, z, w, 2, l, Slate);
        for (int i = 4; i < w - 8; i += 12)
            for (int k : {z, f}) {
                fill(x + i, y + 4, k, 8, 7, 1, Glass);
                fill(x + i + 4, y + 4, k, 1, 7, 1, Iron);
                fill(x + i - 1, y + 3, k - 1, 10, 1, 3, White);
            }
        for (int i = 5; i < l - 8; i += 14)
            for (int k : {x, x + w - 1}) {
                fill(k, y + 4, z + i, 1, 7, 8, Glass);
                fill(k, y + 4, z + i + 4, 1, 7, 1, Ink);
            }
        if (!upper) {
            fill(x + w / 2 - 5, y, f - 1, 10, 11, 3, Air);
            fill(x + w / 2 - 5, y, f, 4, 10, 1, Oak);
            fill(x + w / 2 - 4, y + 5, f, 2, 3, 1, Glass);
            fill(x + w / 2 - 7, y + 11, f, 14, 1, 6, Teal);
        }
        if (more) {
            stairs(x + 2, y, z + l - 6, 16);
            fill(x + 2, y + 14, z + l - 22, 7, 2, 13, Air);
        }
        fill(x + 12, y, z + l / 2, w - 13, 14, 1, Wall);
        fill(x + w / 2, y, z + l / 2, 6, 10, 1, Air);
        desk(x + w - 13, y, z + 4);
        desk(x + 13, y, z + 4);
        fill(x + w - 7, y, f - 13, 5, 2, 10, Teal);
        fill(x + w - 4, y + 2, f - 13, 2, 3, 10, Slate);
        for (int k : {-13, -5})
            fill(x + w - 7, y + 2, f + k, 5, 1, 2, Teal);
        fill(x + 12, y + 13, z + 6, 8, 1, 2, Light);
        fill(x + w - 15, y + 13, f - 8, 8, 1, 2, Light);
        fill(x + w - 7, y, z + l / 2 + 1, 5, 9, 3, Paint);
        fill(x + w - 5, y, z + l / 2 + 4, 1, 8, 1, Oak);
    }
    void office(int x, int z, int n, Byte m = Brick, int w = 46, int l = 42) {
        for (int i = 0; i < n; i++)
            floorPlan(x, G + 16 * i, z, w, l, m, i > 0, i + 1 < n);
        int y = G + 16 * n;
        fill(x + 5, y, z + 6, 10, 4, 7, Steel);
        fill(x + 6, y + 3, z + 6, 8, 1, 7, Iron);
        for (int i = 0; i < 3; i++)
            fill(x + 5, y + i, z + 13, 10, 1, 1, i % 2 ? Steel : Slate);
        fill(x + w - 6, y, z + 5, 1, 9, 1, Iron);
        fill(x + w - 6, y + 9, z + 5, 1, 1, 1, Red);
    }
    void warehouse(int x, int z, int w = 76, int l = 62, Byte cladding = Teal) {
        int f = z + l - 1;
        fill(x, G, z, w, 27, l, cladding);
        fill(x + 1, G, z + 1, w - 2, 27, l - 2, Air);
        for (int d : {0, 1, 2}) {
            int y = G + (d == 0 ? 0 : d == 1 ? 17 : 23);
            fill(x, y, z, w, d == 0 ? 4 : 2, l, d == 0 ? Brick : Paint);
            fill(x + 1, y, z + 1, w - 2, d == 0 ? 4 : 2, l - 2, Air);
        }
        for (int k : {x, x + w - 1})
            for (int i = 3; i < l - 9; i += 12) {
                fill(k, G + 7, z + i, 1, 8, 8, Glass);
                fill(k, G + 7, z + i + 4, 1, 8, 1, Iron);
            }
        for (int i = 0; i < w - 10; i += 12) {
            for (int k : {z, f}) {
                fill(x + i + 2, G + 19, k, 9, 4, 1, Glass);
                fill(x + i + 6, G + 19, k, 1, 4, 1, Iron);
                fill(x + i + 1, G, k, 1, 26, 1, Slate);
            }
        }
        for (int i = 0; i < l; i += 15) {
            for (int k : {x, x + w - 2})
                fill(k, G, z + i, 2, 27, 2, Steel);
            fill(x, G + 25, z + i, w, 2, 2, Steel);
            fill(x + 22, G + 24, z + i, 20, 1, 2, Light);
        }
        fill(x - 1, G + 27, z - 1, w + 2, 2, l + 2, Slate);
        for (int i = 0; i < w; i += 4)
            fill(x + i, G + 29, z, 1, 1, l, Steel);
        for (int i = 0; i < 2; i++) {
            int dx = x + 11 + i * 31;
            fill(dx, G, f, 21, 17, 2, Air);
            for (int a : {-2, 21}) {
                fill(dx + a, G, f, 2, 17, 2, Rust);
                for (int j = 0; j < 8; j += 3)
                    fill(dx + a, G + j, f + 2, 2, 2, 1, Gold);
            }
            fill(dx - 2, G + 17, f, 25, 2, 4, Rust);
            if (!i)
                for (int a = 0; a < 17; a++)
                    fill(dx, G + a, f, 21, 1, 1, a % 4 ? Paint : Wall);
            else
                fill(dx, G + 14, f, 21, 3, 1, Paint);
            fill(dx + 6, G + 16, f + 2, 9, 1, 2, Light);
            for (int a : {0, 20})
                fill(dx + a, G - 1, f + 3, 1, 1, 17, Paint);
        }
        // Service mezzanine and shelves
        fill(x + 2, G + 12, z + 1, w - 4, 1, 12, Wood);
        stairs(x + 4, G, z + 24, 12);
        for (int i = 12; i < w - 4; i += 10) {
            fill(x + i, G, z + 11, 1, 17, 1, Iron);
            prop({float(x + i), 21, float(z + 5)}, CRATE);
        }
        fill(x + 12, G + 16, z + 11, w - 14, 1, 1, Gold);
        for (int a : {15, 29, w - 10})
            for (int j = 0; j < 3; j++) {
                fill(x + a, G + j * 6, z + 20, 6, 1, 20, Steel);
                for (int d : {0, 19})
                    fill(x + a, G, z + 20 + d, 1, 17, 1, Gold);
                for (int i = 2; i < 17; i += 6)
                    fill(x + a + 1, G + j * 6 + 1, z + 20 + i, 4, 4, 4, j == 2 ? Blue : Wood);
            }
        for (int i = 0; i < 5; i++)
            prop(V{float(x + 11 + i * 5), 8, float(f - 9)}, i == 4 ? BARREL : CRATE);
    }
    void gantry(int x, int z) {
        for (int i : {0, 55}) {
            fill(x + i, G, z, 4, 48, 5, Rust);
            fill(x + i - 2, G, z - 2, 8, 5, 9, Iron);
            for (int j = 0; j < 8; j++)
                fill(x + i - 1, G + 6 + j * 5, z, 6, 1, 6, Copper);
            for (int j = 0; j < 11; j++)
                fill(x + i + (i ? -j : j), G + 33 + j, z, 4, 2, 3, Rust);
        }
        fill(x - 6, G + 44, z, 71, 5, 5, Rust);
        fill(x - 6, G + 49, z, 71, 1, 5, Gold);
        for (int i = 0; i < 65; i += 4)
            fill(x - 4 + i, G + 45, z + 5, 2, 3, 1, Copper);
        fill(x + 16, G + 42, z - 1, 11, 3, 7, Iron);
        for (int i : {17, 24})
            fill(x + i, G + 27, z + 2, 1, 16, 1, Iron);
        fill(x + 16, G + 25, z + 1, 11, 3, 3, Gold);
        fill(x + 20, G + 21, z + 2, 2, 4, 2, Steel);
    }
    void tower(int x = 42, int z = 178) {
        for (int a : {0, 25})
            for (int b : {0, 21}) {
                fill(x + a, G, z + b, 2, 20, 2, Wood);
                fill(x + a, G + 3, z + b, 2, 2, 2, Copper);
            }
        fill(x - 1, G + 20, z - 1, 29, 2, 25, Oak);
        fill(x, G + 22, z, 27, 11, 23, Copper);
        fill(x + 1, G + 22, z + 1, 25, 11, 21, Air);
        fill(x + 3, G + 25, z + 22, 21, 5, 1, Glass);
        for (int i : {8, 13, 18})
            fill(x + i, G + 25, z + 22, 1, 5, 1, Paint);
        fill(x - 2, G + 33, z - 2, 31, 2, 27, Slate);
        fill(x + 5, G + 35, z + 8, 8, 4, 6, White);
    }
    void base(bool coast = false) {
        fill(0, 0, 0, N, 1, N, Stone);
        fill(4, 1, 4, coast ? 193 : 248, 6, 248, Dirt);
        fill(4, 7, 4, coast ? 193 : 248, 1, 248, Crete);
        fill(113, 7, 4, 34, 1, 248, Road);
        fill(4, 7, 75, coast ? 193 : 248, 1, 25, Road);
        for (int i = 6; i < 245; i += 12) {
            fill(129, 7, i, 1, 1, 6, Paint);
            if (i < (coast ? 193 : 245))
                fill(i, 7, 87, 6, 1, 1, Paint);
        }
        for (int i : {114, 145})
            fill(i, 7, 6, 1, 1, 242, Paint);
        for (int i : {28, 106, 166, 230})
            lamp(149, i);
        for (int x = 10; x <= (coast ? 180 : 245); x += 18) {
            tree(x, 10, 20 + x % 13);
            tree(x, 244, 17 + x % 14);
        }
        for (int z = 34; z < 236; z += 19) {
            tree(8, z, 24 + z % 12);
            if (!coast)
                tree(246, z, 21 + z % 13);
        }
    }
    void industry() {
        base();
        warehouse(30, 100);
        office(156, 109, 2);
        tower();
        gantry(42, 68);
        warehouse(153, 14, 76, 54, Slate);
        for (int i = 0; i < 4; i++) {
            container(28 + i * 18, 24, i % 2 ? Rust : Teal);
            if (i == 2)
                container(64, 24, Gold, 19);
        }
        for (int i = 0; i < 3; i++)
            container(177 + i * 18, 177, i == 0 ? Blue : Rust);
        fill(205, 8, 112, 23, 4, 38, Stone);
        stairs(209, 8, 153, 4);
        for (int i = 0; i < 3; i++) {
            fill(207, 12, 117 + i * 10, 13, 6, 8, Teal);
            fill(210, 18, 118 + i * 10, 6, 2, 6, Iron);
            fill(221, 12, 118 + i * 10, 3, 15, 4, Rust);
            fill(221, 25, 118 + i * 10, 3, 3, 4, Paint);
        }
        for (int i = 0; i < 3; i++)
            prop({float(26 + 5 * i), 8, 166}, CRATE);
        prop({70, 8, 165}, BARREL);
        prop({13, 8, 126}, BARREL);
    }
};
