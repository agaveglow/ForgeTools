import { isBuildAssemblySnapshot, type ProfileSave, type WorldSave } from '../sim/save';

export interface SaveBundle {
  /** Version of this storage envelope, separate from the simulation save format. */
  version: 1;
  savedAt: number;
  profile: ProfileSave;
  world: WorldSave;
}

export interface SaveStore {
  load(): Promise<SaveBundle | undefined>;
  save(bundle: SaveBundle): Promise<void>;
}

const DATABASE = 'makedo-local';
const DATABASE_VERSION = 1;
const STORE = 'snapshots';
const CURRENT_SAVE = 'current';

/**
 * Browser persistence adapter. IndexedDB commits a whole snapshot in one transaction:
 * an interrupted write leaves the previous valid snapshot intact.
 *
 * This module is deliberately outside src/sim; simulation data remains plain serialisable
 * objects and can later be stored by a server implementation of SaveStore.
 */
export class IndexedDbSaveStore implements SaveStore {
  private database?: Promise<IDBDatabase>;

  async load(): Promise<SaveBundle | undefined> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).get(CURRENT_SAVE);
      let result: SaveBundle | undefined;
      let invalid = false;
      request.onsuccess = () => {
        const value: unknown = request.result;
        if (value === undefined) result = undefined;
        else if (isSaveBundle(value)) result = value;
        else invalid = true;
      };
      request.onerror = () => reject(request.error ?? new Error('Could not read the MakeDo save.'));
      tx.oncomplete = () => {
        if (invalid) reject(new Error('The saved MakeDo data is not recognised. The existing data has been left untouched.'));
        else resolve(result);
      };
      tx.onerror = () => reject(tx.error ?? new Error('Could not read the MakeDo save.'));
      tx.onabort = () => reject(tx.error ?? new Error('The MakeDo save read was interrupted.'));
    });
  }

  async save(bundle: SaveBundle): Promise<void> {
    if (!isSaveBundle(bundle)) throw new Error('Refusing to write an invalid MakeDo save.');
    const db = await this.open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(bundle, CURRENT_SAVE);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Could not save MakeDo.'));
      tx.onabort = () => reject(tx.error ?? new Error('The MakeDo save was interrupted.'));
    });
  }

  private open(): Promise<IDBDatabase> {
    if (this.database) return this.database;
    if (typeof indexedDB === 'undefined') {
      return Promise.reject(new Error('This browser does not support local game saves.'));
    }
    const opening = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => reject(request.error ?? new Error('Could not open local game storage.'));
      request.onblocked = () => reject(new Error('Local game storage is busy in another tab. Close other MakeDo tabs and try again.'));
    }).catch((error: unknown) => {
      this.database = undefined;
      throw error;
    });
    this.database = opening;
    return opening;
  }
}

function isSaveBundle(value: unknown): value is SaveBundle {
  if (!value || typeof value !== 'object') return false;
  const bundle = value as Partial<SaveBundle>;
  return bundle.version === 1
    && typeof bundle.savedAt === 'number' && Number.isFinite(bundle.savedAt)
    && !!bundle.profile && typeof bundle.profile === 'object'
    && bundle.profile.version === 1
    && typeof bundle.profile.id === 'string'
    && typeof bundle.profile.name === 'string'
    && !!bundle.profile.skills && typeof bundle.profile.skills === 'object'
    && Array.isArray(bundle.profile.blueprints)
    && Array.isArray(bundle.profile.favours)
    && !!bundle.world && typeof bundle.world === 'object'
    && bundle.world.version === 1
    && typeof bundle.world.seed === 'number' && Number.isFinite(bundle.world.seed)
    && typeof bundle.world.clock === 'number' && Number.isFinite(bundle.world.clock)
    && Array.isArray(bundle.world.packs)
    && bundle.world.packs.every((id) => typeof id === 'string')
    && Array.isArray(bundle.world.players)
    && !!bundle.world.changed && typeof bundle.world.changed === 'object'
    && ((bundle.world.changed as Partial<WorldSave['changed']>).assemblies === undefined
      || (Array.isArray((bundle.world.changed as Partial<WorldSave['changed']>).assemblies)
        && (bundle.world.changed as Partial<WorldSave['changed']>).assemblies!.every(isBuildAssemblySnapshot)))
    && typeof bundle.world.nextPiece === 'number' && Number.isFinite(bundle.world.nextPiece);
}
