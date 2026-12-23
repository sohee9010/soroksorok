import { useEffect, useRef, useState } from "react";
import { copyText } from "../lib/clipboard";
import { noteAsText, renderNoteImage, saveImage, sendText } from "../lib/share";
import { PAPERS, type Note, type PaperId } from "../lib/types";
import Overlay from "./Overlay";
import PaperPicker from "./PaperPicker";
import ui from "../styles/ui.module.css";
import styles from "./ShareSheet.module.css";

type Sharable = Pick<Note, "type" | "title" | "to" | "from" | "content" | "date" | "font" | "paper">;

interface Props {
  note: Sharable;
  onPaperChange: (p: PaperId) => void;
  onClose: () => void;
  /** 끝난 뒤 보여 줄 짧은 안내 */
  onDone: (message: string) => void;
}

/** 전달하기: 종이 이미지 미리 보기 → 이미지 저장 / 공유하기(기기 공유 시트) / 복사 */
export default function ShareSheet({ note, onPaperChange, onClose, onDone }: Props) {
  const [image, setImage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const key = [note.type, note.title, note.to, note.from, note.content, note.date, note.font, note.paper].join("\u0000");
  const noteRef = useRef(note);
  noteRef.current = note;

  useEffect(() => {
    let alive = true;
    setImage(null);
    setFailed(false);
    renderNoteImage(noteRef.current).then(
      (url) => alive && setImage(url),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [key]);

  const finish = (message: string) => {
    onClose();
    onDone(message);
  };

  const label = note.type === "letter" ? "편지" : "글";
  const obj = note.type === "letter" ? "편지를" : "글을";

  return (
    <Overlay variant="sheet" title={`${label} 전달하기`} description="소중한 사람에게 다정한 낱말을 고이 담아 전해 보세요." onClose={onClose}>
      <div className={styles.preview}>
        {image ? (
          <img src={image} alt={`${PAPERS.find((p) => p.id === note.paper)?.label ?? ""} 종이에 쓴 ${label} 미리 보기`} />
        ) : (
          <p className={styles.loading}>{failed ? "미리 보기를 만들지 못했어요." : "종이에 옮겨 적는 중…"}</p>
        )}
      </div>

      <PaperPicker value={note.paper} onChange={onPaperChange} />

      <div className={styles.actions}>
        <button
          type="button"
          className={ui.button}
          disabled={!image || busy}
          onClick={async () => {
            if (!image) return;
            setBusy(true);
            const ok = await saveImage(image, `sorok-${note.date}.png`);
            setBusy(false);
            finish(ok ? "이미지를 저장했어요." : "이미지를 저장하지 못했어요.");
          }}
        >
          이미지로 저장
        </button>
        <div className={styles.row}>
          <button
            type="button"
            className={ui.buttonSoft}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const r = await sendText(noteAsText(note));
              setBusy(false);
              if (r === "shared") onClose();
              else finish(r === "copied" ? `${obj} 복사했어요. 붙여 넣어 보내 보세요.` : "보내지 못했어요.");
            }}
          >
            공유하기
          </button>
          <button
            type="button"
            className={ui.buttonSoft}
            disabled={busy}
            onClick={async () => {
              const ok = await copyText(noteAsText(note));
              finish(ok ? `${obj} 복사했어요.` : "복사하지 못했어요.");
            }}
          >
            글 복사하기
          </button>
        </div>
      </div>
    </Overlay>
  );
}
