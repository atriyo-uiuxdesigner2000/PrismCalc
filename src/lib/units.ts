export interface UnitDef {
  id: string;
  name: string;
  symbol: string;
  toBase: (v: number) => number;
  fromBase: (v: number) => number;
}

export interface UnitCategory {
  id: string;
  label: string;
  baseSymbol: string;
  units: UnitDef[];
}

const linear = (id: string, name: string, symbol: string, factorToBase: number): UnitDef => ({
  id,
  name,
  symbol,
  toBase: (v) => v * factorToBase,
  fromBase: (v) => v / factorToBase,
});

export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: 'length',
    label: 'Length',
    baseSymbol: 'm',
    units: [
      linear('m', 'Meter', 'm', 1),
      linear('km', 'Kilometer', 'km', 1000),
      linear('cm', 'Centimeter', 'cm', 0.01),
      linear('mm', 'Millimeter', 'mm', 0.001),
      linear('um', 'Micrometer', 'μm', 1e-6),
      linear('nm', 'Nanometer', 'nm', 1e-9),
      linear('mi', 'Mile', 'mi', 1609.344),
      linear('yd', 'Yard', 'yd', 0.9144),
      linear('ft', 'Foot', 'ft', 0.3048),
      linear('in', 'Inch', 'in', 0.0254),
      linear('nmi', 'Nautical Mile', 'nmi', 1852),
      linear('au', 'Astronomical Unit', 'AU', 1.495978707e11),
    ],
  },
  {
    id: 'mass',
    label: 'Mass',
    baseSymbol: 'kg',
    units: [
      linear('kg', 'Kilogram', 'kg', 1),
      linear('g', 'Gram', 'g', 0.001),
      linear('mg', 'Milligram', 'mg', 1e-6),
      linear('ug', 'Microgram', 'μg', 1e-9),
      linear('t', 'Metric Tonne', 't', 1000),
      linear('lb', 'Pound', 'lb', 0.45359237),
      linear('oz', 'Ounce', 'oz', 0.028349523125),
      linear('st', 'Stone', 'st', 6.35029318),
      linear('amu', 'Atomic Mass Unit', 'u', 1.6605390666e-27),
    ],
  },
  {
    id: 'temperature',
    label: 'Temperature',
    baseSymbol: 'K',
    units: [
      {
        id: 'c',
        name: 'Celsius',
        symbol: '°C',
        toBase: (v) => v + 273.15,
        fromBase: (v) => v - 273.15,
      },
      {
        id: 'f',
        name: 'Fahrenheit',
        symbol: '°F',
        toBase: (v) => ((v - 32) * 5) / 9 + 273.15,
        fromBase: (v) => ((v - 273.15) * 9) / 5 + 32,
      },
      {
        id: 'k',
        name: 'Kelvin',
        symbol: 'K',
        toBase: (v) => v,
        fromBase: (v) => v,
      },
      {
        id: 'r',
        name: 'Rankine',
        symbol: '°R',
        toBase: (v) => (v * 5) / 9,
        fromBase: (v) => (v * 9) / 5,
      },
    ],
  },
  {
    id: 'time',
    label: 'Time',
    baseSymbol: 's',
    units: [
      linear('s', 'Second', 's', 1),
      linear('ms', 'Millisecond', 'ms', 1e-3),
      linear('us', 'Microsecond', 'μs', 1e-6),
      linear('ns', 'Nanosecond', 'ns', 1e-9),
      linear('min', 'Minute', 'min', 60),
      linear('h', 'Hour', 'h', 3600),
      linear('day', 'Day', 'd', 86400),
      linear('wk', 'Week', 'wk', 604800),
      linear('yr', 'Year (365.25d)', 'yr', 31557600),
    ],
  },
  {
    id: 'area',
    label: 'Area',
    baseSymbol: 'm²',
    units: [
      linear('m2', 'Square Meter', 'm²', 1),
      linear('km2', 'Square Kilometer', 'km²', 1e6),
      linear('cm2', 'Square Centimeter', 'cm²', 1e-4),
      linear('mm2', 'Square Millimeter', 'mm²', 1e-6),
      linear('ha', 'Hectare', 'ha', 10000),
      linear('acre', 'Acre', 'acre', 4046.8564224),
      linear('ft2', 'Square Foot', 'ft²', 0.09290304),
      linear('in2', 'Square Inch', 'in²', 0.00064516),
      linear('mi2', 'Square Mile', 'mi²', 2589988.110336),
    ],
  },
  {
    id: 'volume',
    label: 'Volume',
    baseSymbol: 'L',
    units: [
      linear('L', 'Liter', 'L', 1),
      linear('mL', 'Milliliter', 'mL', 0.001),
      linear('m3', 'Cubic Meter', 'm³', 1000),
      linear('cm3', 'Cubic Centimeter', 'cm³', 0.001),
      linear('gal', 'Gallon (US)', 'gal', 3.785411784),
      linear('qt', 'Quart (US)', 'qt', 0.946352946),
      linear('pt', 'Pint (US)', 'pt', 0.473176473),
      linear('cup', 'Cup (US)', 'cup', 0.2365882365),
      linear('floz', 'Fluid Ounce (US)', 'fl oz', 0.0295735295625),
      linear('ft3', 'Cubic Foot', 'ft³', 28.316846592),
    ],
  },
  {
    id: 'speed',
    label: 'Speed',
    baseSymbol: 'm/s',
    units: [
      linear('ms', 'Meters / Second', 'm/s', 1),
      linear('kmh', 'Kilometers / Hour', 'km/h', 1 / 3.6),
      linear('mph', 'Miles / Hour', 'mph', 0.44704),
      linear('fts', 'Feet / Second', 'ft/s', 0.3048),
      linear('kn', 'Knot', 'kn', 1852 / 3600),
      linear('mach', 'Mach (ISA Sea Level)', 'Ma', 340.29),
      linear('c', 'Speed of Light', 'c', 299792458),
    ],
  },
  {
    id: 'energy',
    label: 'Energy',
    baseSymbol: 'J',
    units: [
      linear('J', 'Joule', 'J', 1),
      linear('kJ', 'Kilojoule', 'kJ', 1000),
      linear('MJ', 'Megajoule', 'MJ', 1e6),
      linear('cal', 'Calorie', 'cal', 4.184),
      linear('kcal', 'Kilocalorie', 'kcal', 4184),
      linear('Wh', 'Watt-hour', 'Wh', 3600),
      linear('kWh', 'Kilowatt-hour', 'kWh', 3.6e6),
      linear('eV', 'Electronvolt', 'eV', 1.602176634e-19),
      linear('BTU', 'British Thermal Unit', 'BTU', 1055.05585262),
    ],
  },
  {
    id: 'power',
    label: 'Power',
    baseSymbol: 'W',
    units: [
      linear('W', 'Watt', 'W', 1),
      linear('kW', 'Kilowatt', 'kW', 1000),
      linear('MW', 'Megawatt', 'MW', 1e6),
      linear('mW', 'Milliwatt', 'mW', 0.001),
      linear('hp', 'Horsepower (Mech)', 'hp', 745.6998715822702),
      linear('btuh', 'BTU / Hour', 'BTU/h', 0.2930710701722222),
    ],
  },
  {
    id: 'pressure',
    label: 'Pressure',
    baseSymbol: 'Pa',
    units: [
      linear('Pa', 'Pascal', 'Pa', 1),
      linear('kPa', 'Kilopascal', 'kPa', 1000),
      linear('MPa', 'Megapascal', 'MPa', 1e6),
      linear('bar', 'Bar', 'bar', 100000),
      linear('atm', 'Atmosphere', 'atm', 101325),
      linear('psi', 'Pounds / Sq Inch', 'psi', 6894.757293168),
      linear('mmHg', 'Millimeter Mercury', 'mmHg', 133.322387415),
      linear('torr', 'Torr', 'Torr', 101325 / 760),
    ],
  },
  {
    id: 'data',
    label: 'Data',
    baseSymbol: 'B',
    units: [
      linear('bit', 'Bit', 'b', 0.125),
      linear('B', 'Byte', 'B', 1),
      linear('KB', 'Kilobyte (10³)', 'KB', 1e3),
      linear('MB', 'Megabyte (10⁶)', 'MB', 1e6),
      linear('GB', 'Gigabyte (10⁹)', 'GB', 1e9),
      linear('TB', 'Terabyte (10¹²)', 'TB', 1e12),
      linear('KiB', 'Kibibyte (2¹⁰)', 'KiB', 1024),
      linear('MiB', 'Mebibyte (2²⁰)', 'MiB', 1048576),
      linear('GiB', 'Gibibyte (2³⁰)', 'GiB', 1073741824),
    ],
  },
  {
    id: 'angle',
    label: 'Angle',
    baseSymbol: 'rad',
    units: [
      linear('deg', 'Degree', '°', Math.PI / 180),
      linear('rad', 'Radian', 'rad', 1),
      linear('grad', 'Gradian', 'gon', Math.PI / 200),
      linear('arcmin', 'Arcminute', '′', Math.PI / 10800),
      linear('arcsec', 'Arcsecond', '″', Math.PI / 648000),
      linear('rev', 'Revolution', 'rev', Math.PI * 2),
    ],
  },
];

export function convertUnit(
  value: number,
  fromUnit: UnitDef,
  toUnit: UnitDef
): number {
  if (!Number.isFinite(value)) return NaN;
  if (fromUnit.id === toUnit.id) return value;
  const base = fromUnit.toBase(value);
  return toUnit.fromBase(base);
}

export function formatUnitValue(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (Math.abs(n) < 1e-14 && n !== 0) {
    return n.toExponential(6);
  }
  if (Math.abs(n) < 1e-12) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e10 || (abs > 0 && abs < 1e-5)) {
    return n.toExponential(6).replace(/\.?0+e/, 'e');
  }
  return Number(n.toPrecision(10)).toString();
}
