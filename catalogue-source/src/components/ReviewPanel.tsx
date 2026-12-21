'use client';

import { useEffect, useState } from 'react';
import { CUE_PRESETS } from '@/lib/cue-presets';
import { ROOMS, type RoomId } from '@/lib/rooms';
import { getCue, isSoundOn, previewCue, setCue, setSoundOn, unlock } from '@/lib/sound';
import styles from './ReviewPanel.module.css';

/**
 * The choosing tool. Not part of the finished catalogue — see `lib/review.ts`
 * for how to take it out once Woodlark has decided.
 *
 * It says so on its face, because a client looking at a pilot should never have
 * to guess which parts are the work and which parts are the scaffolding.
 */
export default function ReviewPanel({
  room,
  onRoom,
}: {
  room: RoomId;
  onRoom: (id: RoomId) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cue, setCueState] = useState(CUE_PRESETS[0].id);
  const [soundOn, setSoundState] = useState(false);

  useEffect(() => {
    setCueState(getCue());
    setSoundState(isSoundOn());
  }, []);

  const chooseCue = (id: (typeof CUE_PRESETS)[number]['id']) => {
    setCue(id);
    setCueState(id);
    // Pressing a name is itself the request to hear it, so turn sound on rather
    // than silently doing nothing.
    if (!isSoundOn()) {
      setSoundOn(true);
      setSoundState(true);
    }
    void unlock().then(() => previewCue(id));
  };

  return (
    <div className={styles.root} data-open={open}>
      <button
        type="button"
        className={styles.tab}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {open ? 'Hide' : 'Review'}
      </button>

      {open && (
        <div className={styles.panel}>
          <p className={styles.lede}>
            For choosing. None of this ships — the finished catalogue has one
            sound and one room.
          </p>

          <section className={styles.group}>
            <h2 className={styles.heading}>Page turn</h2>
            <p className={styles.sub}>
              {soundOn ? 'Press a name to hear it.' : 'Press a name to turn sound on and hear it.'}
            </p>
            <ul className={styles.options}>
              {CUE_PRESETS.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className={styles.option}
                    aria-pressed={cue === p.id}
                    onClick={() => chooseCue(p.id)}
                  >
                    <span className={styles.optionName}>{p.name}</span>
                    <span className={styles.optionNote}>{p.note}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className={styles.group}>
            <h2 className={styles.heading}>The room</h2>
            <p className={styles.sub}>
              Three lighting conditions. Veneer genuinely reads differently in
              each, so this may be worth keeping as a control rather than a
              choice.
            </p>
            <ul className={styles.options}>
              {ROOMS.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className={styles.option}
                    aria-pressed={room === r.id}
                    onClick={() => onRoom(r.id)}
                  >
                    <span className={styles.optionName}>
                      {r.name}
                      {r.colourTrue && <em className={styles.true}>colour-true</em>}
                    </span>
                    <span className={styles.optionNote}>{r.note}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <p className={styles.foot}>
            The scale bar in the close-up assumes each photograph shows a whole
            4&nbsp;×&nbsp;8&nbsp;ft sheet. Please confirm.
          </p>
        </div>
      )}
    </div>
  );
}
