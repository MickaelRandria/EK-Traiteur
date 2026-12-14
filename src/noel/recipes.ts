export type Layer = {
  title: string;
  note: string;
};
export type Recipe = {
  name: string;
  flavours: string[];
  intro: string;
  layers: Layer[];
};
const almond: Layer = {
  title: "Biscuit moelleux à l’amande",
  note: "Sous le croustillant, le biscuit donne de la tenue à la tranche. Sa mie souple laisse une note d’amande en fin de bouche.",
};
export const recipes: Recipe[] = [
  {
    name: "L’Intense",
    flavours: ["Chocolat", "Poire", "Praliné"],
    intro:
      "La fraîcheur de la poire adoucit le chocolat noir à 70 %. Le praliné apporte le croquant.",
    layers: [
      {
        title: "Mousse au chocolat 70 %",
        note: "La mousse enveloppe l’insert de poire. Sa texture légère laisse place à la saveur profonde et légèrement amère du chocolat noir.",
      },
      {
        title: "Insert poire",
        note: "Au cœur du chocolat, la poire apporte une touche fruitée et fraîche. Sa douceur équilibre l’amertume du cacao.",
      },
      {
        title: "Croustillant praliné amande et noisette",
        note: "Sous la mousse, le praliné craque sous la dent. L’amande et la noisette prolongent les notes grillées du chocolat.",
      },
      {
        title: "Biscuit moelleux au cacao",
        note: "Le biscuit forme la base de la bûche. Son moelleux contraste avec le praliné et rappelle le cacao de la mousse.",
      },
    ],
  },
  {
    name: "La Douceur",
    flavours: ["Vanille", "Praliné"],
    intro:
      "La vanille se retrouve jusque dans le cœur praliné, sur un fin croustillant de crêpe dentelle.",
    layers: [
      {
        title: "Mousse vanille",
        note: "Une mousse aérienne aux notes rondes de vanille. Elle entoure le crémeux praliné, plus dense et plus intense.",
      },
      {
        title: "Insert crémeux praliné et caviar de vanille",
        note: "Le caviar de vanille, la pulpe riche en grains de la gousse, parfume le cœur fondant de praliné.",
      },
      {
        title: "Croustillant crêpe dentelle et chocolat au lait",
        note: "Le chocolat au lait lie les fins éclats de crêpe dentelle qui craquent sous la dent.",
      },
      almond,
    ],
  },
  {
    name: "L’Ispahan",
    flavours: ["Framboise", "Litchi", "Rose"],
    intro:
      "Un cœur de framboise et de litchi réveille la mousse vanillée, délicatement parfumée à la rose.",
    layers: [
      {
        title: "Mousse vanille et rose",
        note: "La vanille arrondit le parfum floral de la rose. La mousse forme un écrin léger autour des fruits.",
      },
      {
        title: "Insert framboise et litchi",
        note: "La framboise donne au cœur sa couleur vive et son acidité. Le litchi apporte une douceur qui fait écho à la rose.",
      },
      {
        title: "Croustillant amande",
        note: "Cette fine couche d’amande marque une pause croquante entre la mousse et le biscuit. Elle équilibre la douceur des fruits.",
      },
      almond,
    ],
  },
];
