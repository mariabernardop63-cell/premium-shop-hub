/**
 * Dados de localização de Moçambique para o checkout.
 *
 * Tudo em select — o cliente só escolhe, nunca escreve a província/distrito.
 * O frete é grátis na cidade/distrito de Nampula e custa 300 MT no resto do país.
 */

export const FREE_SHIPPING_PROVINCE = "Nampula";
export const FREE_SHIPPING_DISTRICT = "Nampula";
export const STANDARD_SHIPPING_MT = 300;
export const FREE_SHIPPING_LABEL = "Grátis";

export const PROVINCES: string[] = [
  "Cabo Delgado",
  "Gaza",
  "Inhambane",
  "Manica",
  "Maputo Cidade",
  "Maputo Província",
  "Nampula",
  "Niassa",
  "Sofala",
  "Tete",
  "Zambézia",
];

const DISTRICTS: Record<string, string[]> = {
  "Cabo Delgado": [
    "Pemba",
    "Metuge",
    "Mecufi",
    "Chiúre",
    "Ancuabe",
    "Montepuez",
    "Balama",
    "Macomia",
    "Muidumbe",
    "Nangade",
    "Ibo",
    "Quissanga",
    "Meluco",
  ],
  Gaza: [
    "Xai-Xai",
    "Chókwe",
    "Bilene",
    "Massango",
    "Manjacaze",
    "Mabalane",
    "Chigubo",
    "Muvamba",
    "Zavala",
  ],
  Inhambane: [
    "Inhambane",
    "Maxixe",
    "Govuro",
    "Panda",
    "Mabote",
    "Funhalous",
    "Homoine",
    "Jangamo",
  ],
  Manica: [
    "Chimoio",
    "Manica",
    "Gondola",
    "Sussundenga",
    "Mossurize",
    "Báruè",
    "Machaze",
    "Espungabera",
  ],
  "Maputo Cidade": ["Maputo Cidade"],
  "Maputo Província": [
    "Matola",
    "Boane",
    "Magude",
    "Manhiça",
    "Marracuene",
    "Moamba",
    "Namaacha",
    "Matutuíne",
  ],
  Nampula: [
    "Nampula",
    "Angoche",
    "Monapo",
    "Nacala",
    "Nacala-a-Velha",
    "Malema",
    "Memba",
    "Ribaué",
    "Mecuburi",
    "Murrupula",
    "Mogovolas",
    "Moma",
  ],
  Niassa: ["Lichinga", "Cuamba", "Marrupa", "Mandimba", "Nipepe", "Muembe", "Sanga"],
  Sofala: [
    "Beira",
    "Dondo",
    "Nhamatanda",
    "Caia",
    "Búzi",
    "Chemba",
    "Cheringoma",
    "Marromeu",
    "Inchope",
    "Mafambisse",
  ],
  Tete: [
    "Tete",
    "Moatize",
    "Angónia",
    "Changara",
    "Chiúta",
    "Macanga",
    "Magoè",
    "Marávia",
    "Mutarara",
    "Zumbo",
  ],
  Zambézia: [
    "Quelimane",
    "Milange",
    "Mocuba",
    "Magoe",
    "Namacurra",
    "Nicoadala",
    "Inhassunge",
    "Chinde",
    "Mopeia",
    "Morrumbala",
    "Derre",
    "Maja",
  ],
};

const BAIRROS: Record<string, string[]> = {
  Nampula: [
    "Muhalana",
    "Namutequlu",
    "Nanhivara",
    "Nthalikiti",
    "Nipaka",
    "Malauzine",
    "Natacari",
    "Cidade Universitária",
    "Sala",
    "Ronho",
  ],
  "Maputo Cidade": [
    "Polana",
    "Alto Maé",
    "Miramar",
    "Costa do Sol",
    "Sommerschield",
    "Malhangalene",
    "Magoanine",
    "Xipamanine",
    "Hulene",
    "Munhuana",
    "Ingombota",
    "Maianga",
    "Central",
    "Nova",
    "Laico",
    "Santa Apolónia",
    "25 de Junho",
    "Triunfo",
  ],
  Matola: ["Machava", "Albazine", "Mahotela", "Fomento", "1º de Maio"],
  Beira: ["Sármento", "Munhava", "Praia Nova", "Manga", "Estrada Nacional"],
  Quelimane: ["Muale", "Namitabo", "Nhanchite", "Alto Bonito", "Muxima"],
  Pemba: ["Paquetequete", "Natite", "Maiyene"],
  Chimoio: ["24 de Julho", "Solange", "Munhonha"],
  Tete: ["Samora Machel", "Mafonde", "Sol nascente"],
  "Xai-Xai": ["Hambelana", "Zandamela", "Chamane"],
};

export const OTHER_BAIRRO = "Outro bairro (escrever)";

export function districtsFor(province: string): string[] {
  return DISTRICTS[province] ?? [];
}

export function bairrosFor(province: string, district: string): string[] {
  // O bairro é listado por distrito; onde não temos lista, só aparece a opção
  // de escrever — nunca um select vazio.
  if (province === "Maputo Cidade") return [...(BAIRROS["Maputo Cidade"] ?? []), OTHER_BAIRRO];
  return [...(BAIRROS[district] ?? []), OTHER_BAIRRO];
}

export function isFreeShipping(province: string, district: string): boolean {
  return province === FREE_SHIPPING_PROVINCE && district === FREE_SHIPPING_DISTRICT;
}

export function shippingFor(province: string, district: string): number {
  if (!province || !district) return STANDARD_SHIPPING_MT;
  return isFreeShipping(province, district) ? 0 : STANDARD_SHIPPING_MT;
}
