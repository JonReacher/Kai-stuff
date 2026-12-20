#include "game.h"
// Node numbers run down each column. The first effect is the main bonus.
const char *const effects[] = {"Model score", "Train speed", "RP per cycle", "GPU capacity",
                               "New clients", "Loyalty",     "Risk cover",   "Cost cut",
                               "Deal payout", "Ad power"};
const int bonus[] = {1, 4, 1, 4, 3, 1, 1, 1, 4, 2};
const char *const founders[] = {"Scientist", "Engineer", "Pitch ace", "Steward"};
const char *const perks[] = {
    "Start with 65 RP. +25% lab output.", "+30% GPU. Model runs cost 20% less.",
    "+$95k seed. Ads live twice as long.", "Start at 90 trust. Half loan interest."};
const char *const prices[] = {"Open", "Basic", "Pro", "Elite"};
const int price[] = {0, 1, 2, 4};
const char *const policies[] = {"Balanced", "Lab days", "Sales push", "Short week"};
const char *const roles[] = {"Scientists", "Engineers", "Sellers", "Operators", "Auditors"};
const char *const arches[] = {"Dense", "Sparse", "Fast", "Expert", "Hybrid"};
const char *const datasets[] = {"Public", "Licensed", "Synthetic", "Curated", "Private"};
const int arch_node[] = {-1, 6, 19, 36, 66};
const int data_node[] = {-1, 5, 13, 32, 59};
const char *const challenge[] = {"Cache run", "Wire relay", "Code audit"};
const char *const client[] = {"Loop FM",   "Jet Ferry",  "Koi Credit", "Loft Works", "Yuzu Labs",
                              "Silk Post", "Nova Film",  "Orchid Uni", "Mist Audio", "Pike Rail",
                              "Tea Books", "Maple Care", "Bay Boats",  "Aster Net"};
const char *const task[] = {"Serve clients", "Bill $k",   "Earn RP",   "Ship builds",
                            "Win games",     "Buy ranks", "Add seats", "Gain fame"};
const char *const region[] = {"Block", "City", "Coast", "Nation", "Overseas", "Global"};
const Sector markets[] = {
    {"Chat", "A desk assistant", 0, -1, 0, 0}, {"Code", "Developer toolkit", 2, 1, 2, 2},
    {"Canvas", "Art direction", 5, 9, 1, 1},   {"Echo", "Voice & music", 8, 16, 3, 3},
    {"Medic", "Clinical notes", 10, 29, 4, 4}, {"Pilot", "Robot control", 14, 39, 2, 4}};
// 15 columns, six lanes. Each column group adds options to the web.
#define T(n, x, y) {n, x, y}
const Tech tree[NODES] = {T("Word vectors", QUALITY, SPEED),   T("Code tokens", IDEAS, QUALITY),
                          T("GPU pooling", POWER, THRIFT),     T("Demo day", REACH, BOOST),
                          T("Help desk", LOYAL, REACH),        T("Data rights", SHIELD, IDEAS),
                          T("Sparse layers", SPEED, QUALITY),  T("Pair grading", IDEAS, SHIELD),
                          T("Batch queue", POWER, SPEED),      T("Pixel decoder", QUALITY, BOOST),
                          T("Welcome kit", REACH, LOYAL),      T("Clean room", SHIELD, THRIFT),
                          T("Distillation", QUALITY, POWER),   T("Synth corpus", IDEAS, SPEED),
                          T("Cool racks", THRIFT, POWER),      T("Creator fund", BOOST, REACH),
                          T("Wave codec", LOYAL, QUALITY),     T("Proof trails", BOUNTY, SHIELD),
                          T("Long context", QUALITY, IDEAS),   T("Fast kernels", SPEED, POWER),
                          T("Edge caches", POWER, REACH),      T("Trial keys", REACH, BOUNTY),
                          T("User council", LOYAL, IDEAS),     T("Model cards", SHIELD, LOYAL),
                          T("Visual cues", QUALITY, REACH),    T("Smart labels", IDEAS, THRIFT),
                          T("Cold storage", THRIFT, SHIELD),   T("Partner API", BOUNTY, BOOST),
                          T("Local dialects", REACH, QUALITY), T("Care license", SHIELD, BOUNTY),
                          T("Tool calling", QUALITY, LOYAL),   T("Peer review", IDEAS, BOUNTY),
                          T("Curated vault", POWER, IDEAS),    T("App exchange", BOOST, THRIFT),
                          T("Live coaching", LOYAL, SPEED),    T("Incident desk", SHIELD, POWER),
                          T("Expert router", SPEED, QUALITY),  T("Blind tests", IDEAS, QUALITY),
                          T("Mesh network", POWER, THRIFT),    T("Robot SDK", REACH, SPEED),
                          T("Service pact", BOUNTY, LOYAL),    T("Consent vault", SHIELD, IDEAS),
                          T("Token memory", QUALITY, POWER),   T("Lab grants", IDEAS, REACH),
                          T("Smart grid", THRIFT, POWER),      T("Trade fairs", BOOST, BOUNTY),
                          T("City pilots", REACH, SHIELD),     T("Bias probes", SHIELD, QUALITY),
                          T("Symbol engine", QUALITY, SPEED),  T("Noise filters", IDEAS, LOYAL),
                          T("Model shards", POWER, SPEED),     T("Launch stream", BOOST, REACH),
                          T("Concierge", LOYAL, BOOST),        T("Failover plan", SHIELD, THRIFT),
                          T("Self play", SPEED, IDEAS),        T("World model", QUALITY, IDEAS),
                          T("Heat reuse", THRIFT, POWER),      T("Vendor guild", BOUNTY, REACH),
                          T("Fan studio", REACH, LOYAL),       T("Private lake", SHIELD, POWER),
                          T("3D attention", QUALITY, BOOST),   T("Debate lab", IDEAS, SHIELD),
                          T("Light links", POWER, QUALITY),    T("Share codes", BOOST, LOYAL),
                          T("Mentor bots", LOYAL, BOUNTY),     T("Data escrow", SHIELD, REACH),
                          T("Hybrid core", QUALITY, POWER),    T("Live tuning", SPEED, IDEAS),
                          T("Tidal farm", THRIFT, SPEED),      T("Franchise", BOUNTY, THRIFT),
                          T("Global help", REACH, LOYAL),      T("Signal watch", SHIELD, BOOST),
                          T("Tiny giants", QUALITY, THRIFT),   T("Open journal", IDEAS, BOOST),
                          T("Photon bus", POWER, SPEED),       T("Sky banners", BOOST, REACH),
                          T("Town halls", LOYAL, SHIELD),      T("Policy twin", SHIELD, IDEAS),
                          T("Deep planner", SPEED, QUALITY),   T("Causal maps", IDEAS, QUALITY),
                          T("Orbit cluster", POWER, REACH),    T("Embassy", REACH, BOUNTY),
                          T("Legacy grant", BOUNTY, LOYAL),    T("Quiet mode", SHIELD, THRIFT),
                          T("North star", QUALITY, IDEAS),     T("Infinity lab", IDEAS, SPEED),
                          T("Solar ring", POWER, THRIFT),      T("World stage", BOOST, REACH),
                          T("Forever care", LOYAL, QUALITY),   T("Public trust", SHIELD, BOUNTY)};

// One permanent choice per issue, in order. Effects stack with research.
#define STORY(t, b, p, x, q, y)                                                                    \
    {                                                                                              \
        t, b, {p, q}, {                                                                            \
            x, y                                                                                   \
        }                                                                                          \
    }
const Dispatch news[STORIES] = {
    STORY("Lights over Port Ember",
          "Our first demo is on a cafe wall. Two strangers stay past closing. Who gets a key?",
          "An ML student", IDEAS, "A local DJ", REACH),
    STORY("The ferry pitch",
          "A ferry runs free demos on its ticket machines. What should we show commuters?",
          "Offline chat", POWER, "Custom maps", QUALITY),
    STORY("A song in the logs", "A customer made a song from error codes. Our phone lights up.",
          "Press vinyl", BOOST, "Fix the bugs", SHIELD),
    STORY("City hall", "The city offers a disused station. There is only room for one project.",
          "Help center", LOYAL, "Server room", POWER),
    STORY("Tiny rivals",
          "Rival studio Kite opens next door. We share a courtyard and a coffee pot.",
          "Co-host a fair", REACH, "Trade papers", IDEAS),
    STORY("Coast to coast",
          "A fiber line crosses the bay. The operator offers us a seat on the launch team.",
          "Sell capacity", BOUNTY, "Use it to train", SPEED),
    STORY("Signal at noon",
          "A school needs accessible lessons before term. Where should our interns start?",
          "Clear speech", QUALITY, "Family support", LOYAL),
    STORY("Night shift", "Our fans keep the block awake. The tenants have a proposal.",
          "Garden roof", SHIELD, "Water cooling", THRIFT),
    STORY("Hidden gems",
          "The library will digitize a century of papers with us. We can pick a section.",
          "Science", IDEAS, "Local stories", BOOST),
    STORY("A fork in the road",
          "Some early users want to build their own version. They ask for our blessing.",
          "Publish a kit", REACH, "Run a workshop", LOYAL),
    STORY("The national stage", "Port Ember has one slot at the expo. The mayor wants us on stage.",
          "Show a robot", QUALITY, "Pitch buyers", BOUNTY),
    STORY("Paper trail", "A reporter asks what is in our training sets. How do we answer?",
          "Outside review", SHIELD, "Live lab tour", BOOST),
    STORY("Summer blackout",
          "A heat wave trips the grid. We have a season to rethink our power plan.",
          "Store sunlight", THRIFT, "Borrow compute", POWER),
    STORY("The apprentice", "Our first intern is back with a degree and two ideas for a new team.",
          "Faster builds", SPEED, "Fresh labels", IDEAS),
    STORY("Factory floor", "Old fishing boats need new parts. A pilot could keep the fleet afloat.",
          "Predict wear", QUALITY, "Match suppliers", BOUNTY),
    STORY("Over the sea", "An island chain joins the network. Its first request is a surprise.",
          "Translate plays", REACH, "Save dialects", LOYAL),
    STORY("Glass house",
          "The board wants to let visitors see our work. What do we put behind glass?",
          "The test rig", SHIELD, "The GPU wall", POWER),
    STORY("The clock tower",
          "Port Ember turns 200. Our team has a permit to take over the harbor for a day.",
          "Drone show", BOOST, "Free lessons", IDEAS),
    STORY("Common ground", "Kite offers to share a chip design if we help fund their new campus.",
          "Joint factory", THRIFT, "License chips", SPEED),
    STORY("Storm warning",
          "With a storm on the way, our partners need a place to run emergency services.",
          "Backup hub", POWER, "Staff hotline", LOYAL),
    STORY("After the rain",
          "A ruined arcade needs a new purpose. The team votes for two finalists.", "Robot league",
          REACH, "Research club", QUALITY),
    STORY("Ghost signals",
          "A strange result keeps turning up in test runs. Two labs want our help.", "Study causes",
          IDEAS, "Guard users", SHIELD),
    STORY("Far side", "A satellite maker has room for our software on its next launch.",
          "Bill by orbit", BOUNTY, "Tune on board", SPEED),
    STORY("Old friends",
          "The cafe that hosted our first demo is closing. We buy the last two items.",
          "Keep the sign", BOOST, "Save the seats", LOYAL),
    STORY("One world", "The final cables are about to land. Our partners ask what comes next.",
          "Shared servers", POWER, "Open standards", REACH),
    STORY("The sky is open",
          "Every region can now subscribe. Port Ember gathers to hear our promise.",
          "Better models", QUALITY, "Safer models", SHIELD)};
