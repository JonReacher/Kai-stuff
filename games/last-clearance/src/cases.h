#pragma once
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
#define COUNT(a) (sizeof(a)/sizeof((a)[0]))

enum Verdict { ADMIT, DENY, DETAIN, CONFISCATE, QUARANTINE, VERDICTS };
enum Type {
    REGULAR, SPECIAL, NEGATIVE, NEAR, LICENSED, LAST_DAY, COUGH_CLEAR, WATCH_NEAR,
    EXPIRED, MISMATCH, SECTOR, REVOKED, NO_JOB, PURPOSE, TRAVEL_STOP,
    THEFT, ESCAPE, FRAUD, PROPERTY, SABOTAGE, SPY, PLANS, DRUGS, WATCH_HIT,
    AMMO, NO_LICENSE, BAD_SERIAL, VOUCHERS, GOODS, COMMS, LAPSED, EMBARGO,
    POSITIVE, COUGH_POS, HOLD, TYPES
};
enum Order {
    STANDARD, RADIO, VISITS, COPPER, COUGH, CLASS_A, EAST, ALERT,
    ISOLATE, PORT, FILM, NORTH, TRADE, RELAY, SOUTH, COUNT_ORDERS
};
enum Item { PERSONAL, CARGO, RECEIVER, ROUNDS, RATIONS, IMPORTS, TRANSMITTER,
            BLUEPRINTS, NARCOTICS, WIRE, CAMERA, PARTS };
enum Purpose { WORK, VISIT, BUSINESS, HOME };
enum Issuer { CITY, GATE, HARBOR };
enum Symptom { STABLE, FEVER, DRY_COUGH };
enum Status { ACTIVE, VOID };
enum Job { NONE, A_CLASS, B_CLASS };

typedef struct {
    u8 level, variant;
    const char *heading, *rule, *notice;
} Directive;
extern const Directive orders[COUNT_ORDERS];
extern const char *const reasons[TYPES];
typedef struct {
    u8 recent[VERDICTS][3], last_order[2], last_face, gap, last_line;
} History;
typedef struct {
    u32 seed, shifts;
    History history;
    int order, watch_id;
} Desk;
typedef struct {
    int type, face, job, id, pass, dest, origin, issuer, status;
    int purpose, stated, permit_days, employment;
    int symptom, positive, hold;
    int item, variety, serial, license, license_days;
    int wanted, charge, line;
} File;
typedef struct { int action, hits, test; } Ruling;
u32 draw(Desk *d, u32 limit);
void choose_order(Desk *d);
int pick_type(Desk *d);
void prepare(Desk *d, File *f, int type);
Ruling inspect(const Desk *d, const File *f);
int eligible(const Desk *d, int type);
int legacy_code(const File *f, Ruling r);
