const assert = require('assert');
const { ADDONS, resolveAddons, eligible, priceFor } = require('../server/addons');
const svc = (kind, label, item = 'x') => ({ kind, label, item });
const sedanReset = [svc('full', 'Sedan', 'Full Factory Reset')];
const suvReset = [svc('full', 'SUV', 'Full Factory Reset')];
const truckInterior = [svc('interior', 'SUV / Truck', 'Interior Reset')];
const price = (id, services) => priceFor(ADDONS.find(a => a.id === id), services);

assert.deepEqual(ADDONS.map(a => [a.id, a.priceCents]), [['stain', 6000], ['water-stain', 8000], ['pet-hair', 6000], ['odor', 6000], ['3rd-row', 3000], ['leather', 6000], ['engine', 7500], ['leather-coat', 4500], ['fabric-coat', 4500]]);
assert.equal(eligible([{ kind: 'full' }]), true); assert.equal(eligible([{ kind: 'interior' }]), true); assert.equal(eligible([{ kind: 'exterior' }, { kind: 'ceramic' }]), false);

// Interior add-ons: Full Factory Reset or Interior Reset, same price for every size
assert.equal(price('pet-hair', sedanReset), 6000); assert.equal(price('water-stain', truckInterior), 8000);
assert.equal(price('pet-hair', [svc('exterior', 'Sedan')]), null);

// Engine bay: $75 only with a Full Factory Reset
assert.equal(price('engine', sedanReset), 7500); assert.equal(price('engine', truckInterior), null); assert.equal(price('engine', [svc('exterior', 'Sedan')]), null);
assert.throws(() => resolveAddons([['engine']], [{ services: truckInterior }]), /not available/);
// The old paint enhancement add-on is gone: Gloss Boost is its own service now
assert.equal(ADDONS.find(a => a.id === 'paint'), undefined);
// 3rd Row: SUV only, $30
assert.equal(price('3rd-row', suvReset), 3000); assert.equal(price('3rd-row', sedanReset), null); assert.equal(price('3rd-row', truckInterior), 3000, 'Interior SUV / Truck is an SUV option');

// Protection: same rule as interior add-ons
assert.equal(price('leather-coat', sedanReset), 4500); assert.equal(price('fabric-coat', [svc('exterior', 'Sedan')]), null);

// Resolving a booking: duplicates collapse, bad or unavailable add-ons are refused
assert.deepEqual(resolveAddons([['odor', 'odor']], [{ services: sedanReset }]).map(l => l.map(a => a.id)), [['odor']]);
assert.deepEqual(resolveAddons(undefined, [{ services: [svc('exterior', 'Sedan')] }]), [[]]);
assert.throws(() => resolveAddons([['stain']], [{ services: [svc('exterior', 'Sedan')] }]), /not available/);
assert.throws(() => resolveAddons([['paint']], [{ services: suvReset }]), /Unknown add-on/);
assert.throws(() => resolveAddons([['nope']], [{ services: sedanReset }]), /Unknown add-on/);
console.log('addon tests passed');
