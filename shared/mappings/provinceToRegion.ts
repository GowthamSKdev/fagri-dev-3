/**
 * Province to Region Mapping for Italian Provinces
 * Used to display "CE - Campania" format in project lists
 */

export const provinceToRegion: Record<string, string> = {
  // Abruzzo
  "AQ": "Abruzzo", // L'Aquila
  "CH": "Abruzzo", // Chieti
  "PE": "Abruzzo", // Pescara
  "TE": "Abruzzo", // Teramo

  // Basilicata
  "MT": "Basilicata", // Matera
  "PZ": "Basilicata", // Potenza

  // Calabria
  "CZ": "Calabria", // Catanzaro
  "CS": "Calabria", // Cosenza
  "KR": "Calabria", // Crotone
  "RC": "Calabria", // Reggio Calabria
  "VV": "Calabria", // Vibo Valentia

  // Campania
  "AV": "Campania", // Avellino
  "BN": "Campania", // Benevento
  "CE": "Campania", // Caserta
  "NA": "Campania", // Napoli
  "SA": "Campania", // Salerno

  // Emilia-Romagna
  "BO": "Emilia-Romagna", // Bologna
  "FE": "Emilia-Romagna", // Ferrara
  "FC": "Emilia-Romagna", // Forlì-Cesena
  "MO": "Emilia-Romagna", // Modena
  "PR": "Emilia-Romagna", // Parma
  "PC": "Emilia-Romagna", // Piacenza
  "RA": "Emilia-Romagna", // Ravenna
  "RE": "Emilia-Romagna", // Reggio Emilia
  "RN": "Emilia-Romagna", // Rimini

  // Friuli-Venezia Giulia
  "GO": "Friuli-Venezia Giulia", // Gorizia
  "PN": "Friuli-Venezia Giulia", // Pordenone
  "TS": "Friuli-Venezia Giulia", // Trieste
  "UD": "Friuli-Venezia Giulia", // Udine

  // Lazio
  "FR": "Lazio", // Frosinone
  "LT": "Lazio", // Latina
  "RI": "Lazio", // Rieti
  "RM": "Lazio", // Roma
  "VT": "Lazio", // Viterbo

  // Liguria
  "GE": "Liguria", // Genova
  "IM": "Liguria", // Imperia
  "SP": "Liguria", // La Spezia
  "SV": "Liguria", // Savona

  // Lombardia
  "BG": "Lombardia", // Bergamo
  "BS": "Lombardia", // Brescia
  "CO": "Lombardia", // Como
  "CR": "Lombardia", // Cremona
  "LC": "Lombardia", // Lecco
  "LO": "Lombardia", // Lodi
  "MN": "Lombardia", // Mantova
  "MI": "Lombardia", // Milano
  "MB": "Lombardia", // Monza e Brianza
  "PV": "Lombardia", // Pavia
  "SO": "Lombardia", // Sondrio
  "VA": "Lombardia", // Varese

  // Marche
  "AN": "Marche", // Ancona
  "AP": "Marche", // Ascoli Piceno
  "FM": "Marche", // Fermo
  "MC": "Marche", // Macerata
  "PU": "Marche", // Pesaro e Urbino

  // Molise
  "CB": "Molise", // Campobasso
  "IS": "Molise", // Isernia

  // Piemonte
  "AL": "Piemonte", // Alessandria
  "AT": "Piemonte", // Asti
  "BI": "Piemonte", // Biella
  "CN": "Piemonte", // Cuneo
  "NO": "Piemonte", // Novara
  "TO": "Piemonte", // Torino
  "VB": "Piemonte", // Verbano-Cusio-Ossola
  "VC": "Piemonte", // Vercelli

  // Puglia
  "BA": "Puglia", // Bari
  "BT": "Puglia", // Barletta-Andria-Trani
  "BR": "Puglia", // Brindisi
  "FG": "Puglia", // Foggia
  "LE": "Puglia", // Lecce
  "TA": "Puglia", // Taranto

  // Sardegna
  "CA": "Sardegna", // Cagliari
  "NU": "Sardegna", // Nuoro
  "OR": "Sardegna", // Oristano
  "SS": "Sardegna", // Sassari
  "SU": "Sardegna", // Sud Sardegna

  // Sicilia
  "AG": "Sicilia", // Agrigento
  "CL": "Sicilia", // Caltanissetta
  "CT": "Sicilia", // Catania
  "EN": "Sicilia", // Enna
  "ME": "Sicilia", // Messina
  "PA": "Sicilia", // Palermo
  "RG": "Sicilia", // Ragusa
  "SR": "Sicilia", // Siracusa
  "TP": "Sicilia", // Trapani

  // Toscana
  "AR": "Toscana", // Arezzo
  "FI": "Toscana", // Firenze
  "GR": "Toscana", // Grosseto
  "LI": "Toscana", // Livorno
  "LU": "Toscana", // Lucca
  "MS": "Toscana", // Massa-Carrara
  "PI": "Toscana", // Pisa
  "PT": "Toscana", // Pistoia
  "PO": "Toscana", // Prato
  "SI": "Toscana", // Siena

  // Trentino-Alto Adige
  "BZ": "Trentino-Alto Adige", // Bolzano
  "TN": "Trentino-Alto Adige", // Trento

  // Umbria
  "PG": "Umbria", // Perugia
  "TR": "Umbria", // Terni

  // Valle d'Aosta
  "AO": "Valle d'Aosta", // Aosta

  // Veneto
  "BL": "Veneto", // Belluno
  "PD": "Veneto", // Padova
  "RO": "Veneto", // Rovigo
  "TV": "Veneto", // Treviso
  "VE": "Veneto", // Venezia
  "VR": "Veneto", // Verona
  "VI": "Veneto", // Vicenza
};

/**
 * Get region name from province code
 * @param provinceCode - Two-letter province code (e.g., "CE", "TA")
 * @returns Region name or undefined if not found
 */
export function getRegionFromProvince(provinceCode: string): string | undefined {
  return provinceToRegion[provinceCode?.toUpperCase()];
}

/**
 * Format province and region for display
 * @param provinceCode - Two-letter province code (e.g., "CE")
 * @returns Formatted string like "CE - Campania" or just the province code if region not found
 */
export function formatProvinceRegion(provinceCode: string | null | undefined): string {
  if (!provinceCode) return "";
  const region = getRegionFromProvince(provinceCode);
  if (region) {
    return `${provinceCode.toUpperCase()} - ${region}`;
  }
  return provinceCode.toUpperCase();
}
