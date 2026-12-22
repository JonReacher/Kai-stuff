#include "booth.h"
typedef const char *Chat[5];
// Same two replies and follow-ups as the 0.1 conversation window.
static const Chat everyday[]={
    {"My girl put me down as a cook.","On a school form?","What is your specialty?",
     "Yes. Says I guard the soup.","Toast. On a good morning."},
    {"The old cinema has a new roof.","Showing anything?","What about the seats?",
     "Rain. From the outside, at last.","Bring your own. I have a sofa."},
    {"They changed the stamp again.","Which one?","Already?",
     "Round one. Now it is more round.","I just finished washing the old one."},
    {"A bus came in from Birch today.","Still painted blue?","How is the road?",
     "On one side. Yellow on the other.","Smooth. Driver slept through it."},
    {"My sister got a flat by the mill.","Good view?","Is it quiet?",
     "She can see my laundry from there.","Every Sunday. Between whistles."},
    {"Nine has a swimming club now.","You joined?","In that river?",
     "They made me keeper of the towels.","No. The bathhouse. One lane."},
    {"Remember getting lost in shops?","Those big aisles.","I miss the music.",
     "Took an hour to buy a single egg.","My kid thinks I wrote that tune."},
    {"New rules on bringing bees in.","How many can I bring?","Do they need papers?",
     "Depends if you count the queen.","No. Just a very small stamp."},
    {"They lit the path by the canal.","Nice walk home.","Any fish?",
     "Now I can see what I trip over.","One. I know him by name."},
    {"My kid is learning the accordion.","How is that going?","You look tired.",
     "The dog knows when to come in.","She practices before breakfast."},
    {"Coast Road sent us a sack of salt.","For the kitchen?","Trade them something?",
     "For ice. I found out too late.","Two wheels and my good hat."},
    {"Remember phones with little maps?","I still have mine.","I prefer asking.",
     "Does it still say turn left here?","You met half the town that way."},
    {"Roof crew found a rook in the wall.","A bird?","A chess piece?",
     "No. But the bishop is missing.","Yes. Black is up a castle."},
    {"My dad kept every tram receipt.","Why?","Still have them?",
     "He said someday it would add up.","Yes. We wallpapered the hall."},
    {"The orchard has a night market.","After our shift?","What do they sell?",
     "We can catch the morning prices.","Pears. And excuses to stay out."},
    {"New clerk asked what I do here.","And you said?","Did you show the forms?",
     "I keep you supplied with biscuits.","He starts at the bakery tomorrow."}
};
// First conversation of three consecutive completed nights, then three nights off.
static const Chat episodes[]={
    {"My girl wants a boat for the canal.","Can she swim?","How big a boat?",
     "It is for her toy bear. He floats.","About the size of my lunch tin."},
    {"We launched the bear last night.","How far did he get?","Did you use the tin?",
     "Two bridges. I ran the whole way.","Yes. I brought soup in a mug."},
    {"The bear got a letter from Birch.","What did it say?","Mail for a bear?",
     "Please return our little tugboat.","Captain Bear. She framed it."},
    {"They found our old trolley bell.","The one from your line?","Does it work?",
     "Yes. I knew the dent right away.","Ask me again in my good ear."},
    {"We hung the bell at the new stop.","When is the first run?","Who gets to ring it?",
     "Sunday. My kid has us on the list.","She pulled rank. School monitor."},
    {"We rode the whole line on Sunday.","How was the bell?","Did she like it?",
     "Loud. I bought us both wool hats.","She made me punch her ticket."},
    {"My sister sent seeds from the coast.","What kind?","Where will you plant them?",
     "The label washed off on the ferry.","Window box. Full sun until nine."},
    {"Remember those mystery seeds?","Any luck?","Still a mystery?",
     "Six green shoots and one old nail.","I asked a farmer. He just smiled."},
    {"The mystery crop is ready.","What did you grow?","Is there enough for two?",
     "Radishes. All six came up at once.","Three each. I brought the salt."}
};

const char *const *conversation(void) {
    int part=S.profile.story;
    G.talk++;
    if(S.chats++==0 && part%6<3) {
        S.story_seen=1;
        return episodes[(part/6)*3+part%6];
    }
    if(part%6>=3) S.story_seen=1;
    int index=draw(&S.desk,16+COUNT(everyday));
    u8 *last=S.profile.last_chat;
    while(index+1==last[0] || index+1==last[1] || index+1==last[2] || index+1==last[3])
        index=(index+1)%(16+COUNT(everyday));
    last[3]=last[2]; last[2]=last[1]; last[1]=last[0]; last[0]=index+1;
    if(index<16) return (const char *const *)BASE(0x62f8)+5*index;
    return everyday[index-16];
}
