#pragma once
#include "tools.h"
void block(float x, float y, float z, float w, float h, float l, Byte m) {
    DrawCube({x, y, z}, w, h, l, color(m));
}
void orient(V p, Quaternion q) {
    V a;
    float angle;
    QuaternionToAxisAngle(q, &a, &angle);
    rlPushMatrix();
    rlTranslatef(p.x, p.y, p.z);
    rlRotatef(angle * RAD2DEG, a.x, a.y, a.z);
}
void beam(V a, V b, float w, float d, Byte m) {
    V v = b - a;
    orient((a + b) * .5, QuaternionFromVector3ToVector3(up, norm(v)));
    block(0, 0, 0, w, len(v), d, m);
    rlPopMatrix();
}
void drawBody(Body &b) {
    orient(b.pos(), b.rot());
    for (auto &box : b.boxes)
        DrawCubeV(box.p, box.s, color(box.m));
    rlPopMatrix();
}
void drawCar(Vehicle &car) {
    auto s = fleet[car.id];
    float w = s.width, l = s.length;
    Byte paint = s.paint;
    int id = car.id;
    bool truck = id == 5, industrial = id >= 2 && id <= 4;
    orient(car.body->pos(), car.body->rot());
    block(0, -.23, 0, w - .4, 1.85, l - .45, Iron);
    block(0, .74, 0, w, 1.95, l, paint);
    float cabin = truck ? -5 : id == 0 ? -1.3f : id == 1 ? -4.3f : industrial ? 1.f : .55f;
    float width = w - (industrial ? 2.7f : .85f),
          height = id == 6               ? 1.9f
                   : industrial || truck ? 4.6f
                                         : 3.2f,
          depth = id == 6 ? 7 : 6;
    block(0, 1.67f + height * .5f, cabin, width - .16f, height, depth, Glass);
    block(0, 1.66f + height, cabin, width + .28, .58, depth + .45, paint);
    block(0, 1.94f + height, cabin, width - .88, .17, depth - .53, Steel);
    for (int a : {-1, 1}) {
        float x = a * (width * .5f - .23f);
        for (int b : {-1, 1})
            block(x, 1.7f + height * .5f, cabin + b * (depth * .5f - .17f), .59, height, .58, paint);
        block(x, 2.8, cabin + .2, .5, 2.4, .35, Ink);
        block(a * w * .51f, 2.45, cabin - 1.75, .9, .72, .89, Iron);
        block(a * (w * .5f - .36f), .56, cabin + 1, .83, .27, 1.21, Iron);
        block(a * w * .31f, 1, -l * .5f, 1.66, .76, .35, car.hp > 42 ? Light : Ink);
        block(a * w * .36f, .8, l * .5f, .93, 1.05, .39, Red);
        block(a * w * .48f, .28, 0, .55, .51, l - .5, industrial ? Gold : Paint);
    }
    if (car.hp > 20)
        block(0, -.17, -l * .5f, w + .3, .54, .68, Steel);
    block(0, 0, l * .5f, w, .46, .74, Steel);
    block(0, .66, -l * .5f, w * .44f, 1.2, .21, Iron);
    for (int j = -1; j < 2; j++)
        block(0, .7f + j * .35, -l * .5f - .13f, w * .4, .09, .19, Steel);
    if (id == 0 || id == 5) {
        block(0, 1.68, l * .26f, w - .6, .15, l * .42f, Ink);
        for (int i : {-1, 1})
            block(i * (w * .5f - .26), 2.5, l * .26f, .53, 1.9, l * .48f, paint);
        block(0, 2.4, l * .5f - .21, w, 1.8, .42, paint);
    }
    if (id == 1) {
        block(0, 3.32, 3.66, w, 5.31, 10.8, Cream);
        block(0, 2.85, 3.7, w + .1, 1, 10.8, Teal);
        block(0, 3.55, 9.1, .18, 4.93, .25, Steel);
    }
    if (id == 2) {
        for (int i : {-1, 1}) {
            block(i * 2.7, 5, -5.4, .69, 14, .88, Iron);
            block(i * 2.7, car.lift * 11 + 1, -5.9, .52, 6, .54, Steel);
        }
        block(0, car.lift * 12 - .6, -5.91, 6.8, 2, .84, Gold);
    }
    if (id == 3) {
        V start{0, 2, -3}, joint{0, 12 + car.lift * 6, -7 - car.reach * 6};
        beam(start, joint, 2.35, 2.35, Gold);
        beam(joint, car.tip(), 1.8, 2, Gold);
        beam({1, 2, -3}, joint + V{1, 0, -1.5}, .64, .72, Steel);
        block(joint.x, joint.y, joint.z, 3.5, 2.65, 2.65, Iron);
    }
    if (id == 4)
        for (int i : {-1, 1})
            beam({i * 4.f, 0, -3}, car.tip() + V{i * 6.f, 0, 0}, 1.2, 1.2, Steel);
    if (industrial || truck) {
        block(0, height + 2.5, cabin, 1.04, 1.25, 1.04, Plastic);
        block(w * .35, 3, 4, .85, 5, .85, Iron);
    }
    for (int i = 0; i < 4; i++) {
        float sign = i & 1 ? 1 : -1;
        rlPushMatrix();
        rlTranslatef(sign * w * .48, -1 - car.spring[i], (i & 2 ? 1 : -1) * l * .32);
        if (i < 2)
            rlRotatef(-car.steer * 28, 0, 1, 0);
        rlRotatef(-car.roll * RAD2DEG, 1, 0, 0);
        for (int j = 0; j < 4; j++) {
            rlRotatef(45, 1, 0, 0);
            block(0, 0, 0, 1.44, 3.25, 1.32, Ink);
        }
        block(sign * .77, 0, 0, .18, 1.72, 1.72, Steel);
        block(sign * .92, 0, 0, .21, .88, .88, industrial ? Gold : Iron);
        rlPopMatrix();
    }
    if (id == 3 || id == 4)
        for (int i : {-1, 1})
            block(i * w * .45, -1, 0, 2, 2.8, l * .8, Ink);
    rlPopMatrix();
    if (car.tool)
        drawBody(*car.tool);
    if (id == 5) {
        orient(car.tool->pos(), car.tool->rot());
        for (int i : {-1, 1})
            block(i * 5, 2, 0, 1, 5.5, 11, Gold);
        block(0, 2, -5.1, 10, 5.5, 1, Gold);
        rlPopMatrix();
    }
}
// Camera-local, articulated glove and tool geometry. The grip is the pivot.
void hands(Play &p) {
    BeginMode3D({{0, 0, 0}, {0, 0, -1}, up, 60, 0});
    float a = sinf(p.swing * PI), bob = sinf(p.pl.bob) * .036f;
    int t = p.state.tool;
    rlPushMatrix();
    rlTranslatef(.72f + bob - (t == 0 ? a * .4f : 0), -.65f + abs(bob) - .13f * a, -1.52f + a * .13f);
    rlRotatef(t == 0 ? -48 : -17, 0, 1, 0);
    rlRotatef(t == 0 ? -16 - a * 64 : 8 - a * 6, 1, 0, 0);
    auto hand = [](float x, float y, float z, int s) {
        beam({s * .27f, -.58f, .65f}, {x, y - .09f, z + .08f}, .25, .29, Slate);
        block(x, y - .125, z + .08, .26, .17, .27, Copper);
        block(x, y, z + .05, .29, .23, .28, Ink);
        block(x, y + .06, z - .02, .26, .14, .26, Oak);
        for (int j = 0; j < 4; j++)
            block(x + (j - 1.5) * .058, y + .03, z - .16, .05, .18, .079, Iron);
        block(x - s * .129, y + .1, z, .09, .09, .19, Ink);
    };
    if (t == 0) {
        block(0, .18, 0, .093, 1.47, .114, Wood);
        block(0, .09, 0, .109, .8, .126, Oak);
        block(0, .68, 0, .135, .17, .15, Gold);
        block(0, .86, 0, .25, .245, .53, Iron);
        for (float z : {-.27f, .27f})
            block(0, .86, z, .29, .285, .085, Steel);
        block(0, .995, 0, .12, .05, .12, Plastic);
        block(0, .86, -.303, .19, .19, .062, Crete);
        for (float z : {-.185f, .185f})
            block(0, .86, z, .264, .26, .021, Slate);
        block(-.128, .859, 0, .012, .13, .21, Slate);
        for (int i = 0; i < 3; i++)
            block(-.137, .86, -.052 + i * .052, .01, .083, .022, Gold);
        for (int i = 0; i < 5; i++)
            block(0, .135f + i * .053f, 0, .117, .017, .135, Ink);
        hand(0, 0, 0, 1);
    } else {
        Byte c = t == 1   ? Gold
                 : t == 2 ? Teal
                 : t == 3 ? Slate
                 : t == 4 ? Rust
                 : t == 5 ? Red
                 : t == 6 ? Wood
                          : Blue;
        block(0, .14, 0, .15, .49, .18, Ink);
        block(0, .21, -.25, .34, .28, .68, c);
        block(0, .24, .1, .35, .29, .15, Iron);
        block(0, .32, -.24, .23, .16, .61, Slate);
        for (int i = 0; i < 5; i++)
            block(-.172, .215, -.07 - i * .062, .03, .12, .031, Iron);
        block(-.01, .41, -.32, .11, .022, .16, Light);
        if (t == 1) {
            block(0, .19, -1.04, .07, .22, 1.19, Steel);
            for (int i = 0; i < 15; i++)
                block(0, .07, -.6 - i * .07 - a * .025, .096, .075, .037, Iron);
            block(0, .46, -.51, .49, .07, .075, Ink);
        } else if (t == 2 || t == 4) {
            block(0, .19, -.66, .24, .22, .21, Iron);
            block(0, .19, -.96, .084, .084, .53, t == 4 ? Gold : Steel);
            if (t == 2)
                for (int i = 0; i < 7; i++)
                    block(0, .19, -.77 - i * .061, .11, .11, .031, Iron);
            if (t == 4)
                block(0, .19, -1.24, .065, .065, .15, Light);
        } else if (t == 7) {
            for (int i : {-1, 1}) {
                block(i * .21, .17, -.74, .1, .17, .54, Iron);
                block(i * .21, .17, -1, .11, .25, .12, Light);
            }
        } else {
            block(0, .21, -.72, .31, .31, .47, Iron);
            block(0, .21, -.94, .38, .38, .16, c);
            if (t == 5)
                block(0, -.24, -.31, .5, .86, .44, Red);
            if (t == 6)
                block(0, -.03, -.45, .15, .54, .31, Gold);
        }
        hand(0, -.04, 0, 1);
        hand(-.18, .04, -.43, -1);
    }
    rlPopMatrix();
    EndMode3D();
}
