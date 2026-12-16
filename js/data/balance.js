// Current columns from the three event bulletins, never applied across seasons.
// Spa D24: min kg, kW below 250 km/h, maximum stint MJ, docking seconds.
const hyper = {
  "Alpine A424": [1043, 520, 902, 1],
  "Aston Martin Valkyrie": [1035, 520, 908, 0],
  "BMW M Hybrid V8": [1049, 503, 907, 1],
  "Cadillac V-Series.R": [1042, 501, 906, 1],
  "Ferrari 499P": [1057, 489, 897, 1.2],
  "Peugeot 9X8": [1030, 520, 902, 1.2],
  "Porsche 963": [1055, 494, 905, 1],
  "Toyota GR010 - Hybrid": [1069, 480, 905, 1.2],
};
// Spa D23: base kg before entry success ballast, power map, maximum MJ.
const gt = {
  "Aston Martin Vantage AMR LMGT3": [1345, "P17", 668],
  "BMW M4 LMGT3": [1346, "P9", 671],
  "Corvette Z06 LMGT3.R": [1370, "P12", 682],
  "Ferrari 296 LMGT3": [1342, "P18", 657],
  "Ford Mustang LMGT3": [1332, "P1", 683],
  "Lexus RC F LMGT3": [1354, "P4", 678],
  "McLaren 720S LMGT3 Evo": [1365, "P15", 686],
  "Mercedes-AMG LMGT3": [1353, "P15", 700],
  "Porsche 911 GT3 R LMGT3": [1335, "P14", 659],
};
// IWSC 24-28: minimum kg, total L. Minimum full refueling time 40 s.
const daytona = {
  "Acura NSX GT3": [1320, 111],
  "Aston Martin Vantage GT3 Evo": [1325, 109],
  "BMW M4 GT3": [1310, 101],
  "Chevrolet Corvette Z06 GT3.R": [1335, 105],
  "Ferrari 296 GT3": [1365, 104],
  "Ford Mustang GT3": [1330, 109],
  "Lamborghini Huracan GT3 EVO2": [1355, 109],
  "Lexus RC F GT3": [1370, 107],
  "McLaren 720S GT3 EVO": [1330, 113],
  "Mercedes AMG GT3": [1375, 103],
  "Porsche 911 GT3 R (992)": [1325, 97],
};
export function balance(p) {
  if (p.track === 1 && p.date === "2025-05-10" && p.series === "WEC") {
    const proto = p.category === "HYPERCAR";
    const row = (proto ? hyper : p.category === "LMGT3" ? gt : {})[p.model];
    if (row) {
      const [mass, power, energy, dock = 0] = row;
      return {
        mass,
        power,
        energy,
        dock,
        source: proto ? "WEC D24" : "WEC D23",
        url:
          "https://www.dailysportscar.com/wp-content/uploads/2025/05/" +
          (proto ? "Hypercar" : "LMGT3") +
          "-BOP-FIA-WEC-2025-Spa.pdf",
      };
    }
  }
  if (
    p.track === 3 &&
    p.date === "2024-01-27" &&
    p.series === "IMSA" &&
    ["GTD", "GTDPRO"].includes(p.category) &&
    daytona[p.model]
  ) {
    const [mass, litres] = daytona[p.model];
    return {
      mass,
      litres,
      minFill: 40,
      source: "IWSC 24-28",
      url: "https://www.dailysportscar.com/wp-content/uploads/2024/01/2024-Daytona-Rolex-24-GTD-PRO_GTD-BoP.pdf",
    };
  }
  return null;
}
