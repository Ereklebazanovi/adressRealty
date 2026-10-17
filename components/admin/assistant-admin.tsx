"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { ArrowUp, Menu, Paperclip, Square, X, Sparkles } from "lucide-react";
import type { AssistantConversation, CatalogueDrawing, PreparedSource } from "@/lib/assistant/types";
import type { DrawingConfirmation } from "@/lib/project-draft";
import { deleteConversation, messageHistoryHash, prepareDroppedFile, readConversation, readEvents, readingFilesExpired, saveConversation, unsupportedFile } from "@/lib/assistant-client";
import { EXPIRED_READING_REPLY, FILE_RETENTION_REPLY, hasProposal, money, officeError, reviewOf } from "@/lib/assistant-review";
import { flattenPackageImage, packageFileKey } from "@/lib/ai-import-prepare";
import { publishProject } from "@/lib/firebase/project-publish";
import { useAuth } from "./auth-provider";
import { uploadReviewedDrawing } from "./image-upload";
import { refreshSite } from "./refresh-site";
import { AssistantReview } from "./assistant-review";
import { AssistantDialog } from "./assistant-dialog";
import { AssistantConversations, type ConversationRow } from "./assistant-conversations";
import { AssistantWorking, type AssistantWork } from "./assistant-working";
import { confirmationLink, confirmationReply, replyWithQuestions } from "@/lib/assistant-copy";
import { renderPictureCut } from "@/lib/assistant-cut-render";
import { putFile } from "./image-upload";
import { pictureNotice } from "@/lib/assistant-questions";
import { transcriptChunks, type OfficeConversation } from "@/lib/assistant-transcript";
import { AssistantLinks } from "./assistant-links";
import { attachmentLinksIn, replaceAttachmentLinks } from "@/lib/assistant-links";
import { AssistantHelp } from "./assistant-help";

/** Conversation setup happens through messages. Files prepare freely before
 * the first send; then the controller stages them with the proposal's access.
 * Only explicit office handlers change spending limits, access or publication.
 * Link downloads feed the same drop handler before send; URLs never become
 * model instructions. Every paid continuation waits for its durable checkpoint. */
type Attachment = { file: File; sourceLink?: string; drawing?: string; parts: { part: PreparedSource; enabled: boolean }[] };
const suggestions = ["ახალი პროექტის დამატება", "არსებული პროექტის შეცვლა", "კითხვა პროექტებზე"];
export function AssistantAdmin() {
  const { user } = useAuth();
  const [conversation, setConversation] = useState<AssistantConversation | null>(null), current = useRef<AssistantConversation | null>(null);
  const [shared, setShared] = useState<OfficeConversation | null>(null);
  const mirrored = useRef(new Map<string, { keys: string[]; revision: string }>());
  const [rows, setRows] = useState<ConversationRow[]>([]), [text, setText] = useState(""), [attachments, setAttachments] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false), [reading, setReading] = useState(false), [progress, setProgress] = useState("");
  const [work, setWork] = useState<AssistantWork[]>([]);
  const [notice, setNotice] = useState(""), [submitted, setSubmitted] = useState(""), [ceilingReached, setCeilingReached] = useState(false);
  const [drawer, setDrawer] = useState(false), [preview, setPreview] = useState(false), [deleting, setDeleting] = useState<ConversationRow | null>(null);
  const [help, setHelp] = useState(false);
  const [linkUrl, setLinkUrl] = useState(""), [linkBusy, setLinkBusy] = useState(false), [linkDone, setLinkDone] = useState(false);
  const consumedLinks = useRef(new Set<string>());
  const linkNames = useRef(new Map<string, string[]>());
  const [blockers, setBlockers] = useState<{ label: string; hint: string }[] | null>(null), [raise, setRaise] = useState(false);
  const input = useRef<HTMLInputElement>(null), composer = useRef<HTMLTextAreaElement>(null), abort = useRef<AbortController | null>(null), bottom = useRef<HTMLDivElement>(null);
  const linkToken = useCallback(async () => { if (!user) throw new Error("ოფისის ანგარიშით შედით."); return user.getIdToken(); }, [user]);
  const activeKey = user ? `adress-assistant-active:${user.uid}` : "";
  const api = useCallback(async (body?: object, id?: string) => {
    if (!user) throw new Error("ოფისის ანგარიშით შედით.");
    const response = await fetch(`/api/admin/assistant${id ? `?id=${encodeURIComponent(id)}` : ""}`, { method: body ? "POST" : "GET", headers: { authorization: `Bearer ${await user.getIdToken()}`, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "მოთხოვნა ვერ დასრულდა.");
    // Page the shared words without re-fetching originals or paid history.
    while (id && result.office?.next !== undefined) {
      const page = await fetch(`/api/admin/assistant?id=${encodeURIComponent(id)}&after=${result.office.next}`, { headers: { authorization: `Bearer ${await user.getIdToken()}` } });
      const next = await page.json(); if (!page.ok) throw new Error(next.error ?? "საუბარი სრულად ვერ ჩაიტვირთა.");
      result.office.transcript.push(...next.office.transcript); result.office.next = next.office.next;
    }
    return result;
  }, [user]);
  const showConversation = useCallback((value: AssistantConversation) => {
    current.current = value; setConversation(value);
    setRows(old => [{ id: value.id, name: value.stored.draft.project.name, updateTime: value.stored.updateTime, published: value.ledger.published === true, closed: value.ledger.closed, ownerUid: value.ownerUid, ownerName: user?.displayName || user?.email || "ოფისის თანამშრომელი", spent: value.ledger.spent, reserved: value.ledger.reserved, hasTranscript: value.officeShared === true }, ...old.filter(row => row.id !== value.id)]);
  }, [user]);
  const rememberOffice = useCallback((office?: OfficeConversation) => {
    if (office?.row.hasTranscript) mirrored.current.set(office.row.id, { keys: transcriptChunks(office.transcript).map(chunk => JSON.stringify(chunk)), revision: office.row.updateTime });
  }, []);
  const persist = useCallback(async (value: AssistantConversation) => {
    await saveConversation(value); showConversation(value);
    sessionStorage.setItem(`adress-assistant-active:${value.ownerUid}`, value.id);
    if (!value.officeShared) return;
    const pendingText = value.pendingResponse?.content.filter(block => block.type === "text").map(block => block.text).join("\n") ?? "";
    const chunks = transcriptChunks([...value.transcript, ...(pendingText ? [{ role: "assistant" as const, text: pendingText }] : [])]);
    const keys = chunks.map(chunk => JSON.stringify(chunk)), before = mirrored.current.get(value.id);
    const changed = chunks.filter((_, i) => keys[i] !== before?.keys[i]);
    // A mirror failure is visible and stops a new paid send. The local copy
    // is already durable; an explicit next action can safely retry sharing.
    let revision = before?.revision;
    for (let start = 0; start < Math.max(1, changed.length); start += 40) {
      const saved = await api({ action: "share", id: value.id, revision, count: chunks.length, chunks: changed.slice(start, start + 40) });
      revision = saved.revision;
    }
    mirrored.current.set(value.id, { keys, revision: revision! });
  }, [api, showConversation]);
  const open = useCallback(async (id: string) => {
    if (!user) return;
    setBusy(true); setNotice(""); setDrawer(false); setPreview(false); setAttachments([]); setCeilingReached(false); setText(""); setLinkUrl(""); setLinkDone(false); consumedLinks.current.clear(); linkNames.current.clear();
    try {
      const result = await api(undefined, id);
      if (result.readOnly) { current.current = null; setConversation(null); setShared(result.office); sessionStorage.setItem(activeKey, id); return; }
      setShared(null);
      const local = await readConversation(id, user.uid);
      const value: AssistantConversation = local ? { ...local, ...result, officeShared: result.office?.row.hasTranscript === true, interrupted: local.interrupted || !!result.ledger.pending } : { version: 1, id, ownerUid: user.uid, ...result, officeShared: result.office?.row.hasTranscript === true, messages: [], originals: [], receipts: [], transcript: result.office?.transcript ?? [], interrupted: false };
      rememberOffice(result.office);
      if (value.officeShared) value.transcript = result.office.transcript;
      // A successful browser transaction can outlive a failed completion
      // request. A stale ledger must not reopen that acknowledged publication.
      if (local?.ledger.published) value.ledger = { ...value.ledger, closed: true, published: true };
      if (value.ledger.published && !value.transcript.some(m => m.role === "assistant" && confirmationLink(m.text))) {
        const acknowledgement = local?.transcript.findLast(m => m.role === "assistant" && confirmationLink(m.text));
        value.transcript = [...value.transcript, acknowledgement ?? { role: "assistant", text: confirmationReply(value.stored.draft.slug, value.stored.draft.project.visibility, "delayed") }];
      }
      // Opening a stale laptop must never mirror its old words over the phone's
      // newer transcript. Opening is local; the next explicit send preflights.
      await saveConversation(value); showConversation(value);
      if (!value.ledger.closed && local?.messages.length && result.cuts?.length) {
        const synced = { ...value, ...await api({ action: "cut_sync", id, history: local.messages }) };
        await saveConversation(synced); showConversation(synced);
      }
      if (!local && result.ledger.calls && !result.ledger.closed) setNotice("ამ მოწყობილობაზე ადრინდელი ფაილები არ არის. წერა შეგიძლიათ გააგრძელოთ: ასისტენტი წინა საუბრის ტექსტიდან და მიმდინარე შეთავაზებიდან გააგრძელებს.");
      else if (!value.officeShared) setNotice("ამ ძველი საუბრის შეტყობინებები დარჩა მოწყობილობაზე, სადაც დაიწერა. ის მხოლოდ თქვენთვის ჩანს.");
      else if (value.ledger.closed && !value.ledger.published) setNotice("ეს საუბარი შეწყვეტილია. გასაგრძელებლად ახალი საუბარი გახსენით.");
      else if (value.interrupted) setNotice("წინა წაკითხვა შეწყდა. მიღებული მონაცემები შენარჩუნებულია; ავტომატურად აღარ გაგრძელდება.");
    } catch { setNotice("საუბარი ვერ გაიხსნა. განაახლეთ გვერდი და კვლავ სცადეთ."); } finally { setBusy(false); }
  }, [api, rememberOffice, showConversation, user, activeKey]);
  useEffect(() => {
    if (!user) return;
    let active = true;
    void (async () => {
      const result = await api(); if (!active) return; setRows(result.conversations);
      const id = sessionStorage.getItem(`adress-assistant-active:${user.uid}`);
      if (id && result.conversations.some((row: ConversationRow) => row.id === id)) await open(id);
      const cleanup = await api({ action: "cleanup" }); if (active && cleanup.failed.length) setNotice("ზოგი წაკითხვის ასლის წაშლა ვერ დასრულდა. შემდეგ გახსნაზე კვლავ შევამოწმებთ.");
    })().catch(() => { if (active) setNotice("საუბრები ვერ გაიხსნა. განაახლეთ გვერდი ან ოფისის პასუხისმგებელ პირს მიმართეთ."); });
    return () => { active = false; };
  }, [user, api, open]);
  const sharedId = shared?.row.id;
  useEffect(() => {
    if (!sharedId) return;
    let active = true;
    const timer = setInterval(() => { void api(undefined, sharedId).then(result => { if (active) setShared(result.office); }).catch(() => { if (active) setNotice("საუბრის განახლება ვერ დასრულდა."); }); }, 10000);
    return () => { active = false; clearInterval(timer); };
  }, [api, sharedId]);
  useEffect(() => {
    if (!busy && !linkBusy) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    // A link that opens in a new tab leaves this page running. The published
    // project's link appeared while follow-up cleanup was still busy, and the
    // leave warning on it read as "not published yet" (Erekle, 2026-10-16).
    const navigate = (event: MouseEvent) => { const anchor = (event.target as Element).closest("a[href]"); if (anchor && anchor.getAttribute("target") !== "_blank" && !window.confirm("წაკითხვა მიმდინარეობს. გვერდიდან გასვლა შეწყვეტს მას. გახვიდეთ?")) { event.preventDefault(); event.stopPropagation(); } };
    window.addEventListener("beforeunload", warn); document.addEventListener("click", navigate, true);
    return () => { window.removeEventListener("beforeunload", warn); document.removeEventListener("click", navigate, true); };
  }, [busy, linkBusy]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: "nearest", behavior: "instant" }); }, [conversation?.transcript.length, submitted, notice, progress, busy]);
  useEffect(() => () => abort.current?.abort(), []);
  function newChat() { setShared(null); setLinkDone(false); setLinkUrl(""); consumedLinks.current.clear(); linkNames.current.clear(); current.current = null; setConversation(null); setText(""); setAttachments([]); setNotice(""); setCeilingReached(false); setDrawer(false); setPreview(false); sessionStorage.removeItem(activeKey); composer.current?.focus(); }
  async function addFiles(files: File[], sourceLink?: string, drawing?: string) {
    if (shared || busy || current.current?.ledger.closed && !current.current.ledger.published) return false;
    let success = true;
    setBusy(true); setNotice(""); setProgress("მზადდება ფაილები...");
    try {
      for (const file of files) {
        const problem = unsupportedFile(file); if (problem) { setNotice(problem); success = false; continue; }
        // A catalogue drawing is never read by the model: the server links it
        // to its apartments from the catalogue itself, so it has no parts.
        const parts = drawing && sourceLink ? [] : await prepareDroppedFile(file, () => {});
        setAttachments(old => [...old.filter(a => packageFileKey(a.file) !== packageFileKey(file)), { file, parts, ...(sourceLink ? { sourceLink } : {}), ...(drawing && sourceLink ? { drawing } : {}) }]);
      }
    } catch (error) { setNotice(officeError(error, "ფაილი ვერ მომზადდა. სხვა ასლი დაამატეთ.")); success = false; }
    finally { setBusy(false); setProgress(""); if (input.current) input.current.value = ""; composer.current?.focus(); }
    return success;
  }
  async function send(composed?: string) {
    if (shared || busy || linkBusy || !user || current.current?.ledger.closed && !current.current.ledger.published || current.current?.ledger.pending || current.current?.cuts?.some(c => c.status === "pending") || (!(composed ?? text).trim() && !attachments.some(a => a.parts.some(p => p.enabled)))) return;
    const unresolved = attachmentLinksIn(composed ?? text).find(url => !consumedLinks.current.has(url));
    // With the picker already open, reopening it changed nothing on screen and the send looked dead.
    if (unresolved) { if (linkUrl) setNotice("ბმულის ფაილები ჯერ არ დამატებულა. ზემოთ სიაში აირჩიეთ და დააჭირეთ „არჩეული ფაილების დამატება“, ან დახურეთ სია და გააგზავნეთ."); else setLinkUrl(attachmentLinksIn(composed ?? text).filter(url => !consumedLinks.current.has(url)).join("\n")); return; }
    const question = replaceAttachmentLinks(composed ?? text, linkNames.current), files = composed ? [] : attachments;
    if (!question && !files.some(a => a.parts.some(p => p.enabled))) return;
    setText(""); setLinkDone(false); setBusy(true); setNotice(""); setCeilingReached(false); setSubmitted(question || "ფაილები პროექტისთვის"); setProgress("ფიქრობს...");
    const controller = new AbortController(); abort.current = controller; setWork([]); setReading(true);
    let value = current.current, continuation = false, more = true, firstCheckpoint = false;
    try {
      // After publication the same window carries on as an edit of that
      // project, in a new conversation: the published one stays closed for
      // spending (rules) and its proposal is spent (2026-10-16).
      if (value?.ledger.closed && value.ledger.published) {
        // A successful publish may have outlived a failed completion response.
        // Settle its free acknowledgement before opening fresh edit spending.
        await api({ action: "complete", id: value.id });
        const { slug, project } = value.stored.draft, result = await api({ action: "create", slug, kind: "edit" });
        value = { version: 1, ownerUid: user.uid, id: result.stored.draft.id, officeShared: result.officeShared === true, stored: result.stored, ledger: result.ledger, messages: [], sources: [], originals: [], receipts: [],
          transcript: [{ role: "assistant", text: `${project.name}: გამოქვეყნებული პროექტის ცვლილებები ამ საუბარში გრძელდება.` }], interrupted: false };
        await saveConversation(value); showConversation(value);
      }
      if (!value) {
        const result = await api({ action: "create" });
        value = { version: 1, ownerUid: user.uid, id: result.stored.draft.id, officeShared: result.officeShared === true, stored: result.stored, ledger: result.ledger, messages: [], sources: [], originals: [], receipts: [], transcript: [], interrupted: false };
        await saveConversation(value); showConversation(value);
      }
      // Refresh before sharing/staging this message, so a second device cannot
      // overwrite newer words or send the same office message twice in history.
      // This is free; stale/pending state never retries a paid turn.
      const latest = await api({ action: "rebase", id: value.id, historyHash: await messageHistoryHash(value.messages) });
      rememberOffice(latest.office);
      const refreshed: AssistantConversation = { ...value, ...latest, transcript: latest.office?.row.hasTranscript ? latest.office.transcript : value.transcript,
        pendingResponse: latest.messages ? undefined : value.pendingResponse, interrupted: false };
      value = refreshed; await saveConversation(refreshed); showConversation(refreshed);
      const drawings = files.filter(a => a.drawing && a.sourceLink);
      await persist({ ...current.current!, transcript: [...current.current!.transcript, { role: "user", text: question || "ფაილები პროექტისთვის", files: [...files.filter(a => !a.drawing).map(a => a.file.name), ...(drawings.length ? [`კატალოგის ნახაზები: ${drawings.length}`] : [])] }] });
      setSubmitted("");
      if (drawings.length) {
        const vip = current.current!.stored.draft.project.visibility === "vip", token = await user.getIdToken(), uploaded: CatalogueDrawing[] = [];
        setProgress(`მზადდება ნახაზები (0/${drawings.length})...`);
        // Four at a time: one by one, 34 drawings kept the office waiting.
        for (let i = 0; i < drawings.length; i += 4) {
          if (controller.signal.aborted) throw new Error("წაკითხვა შეჩერებულია.");
          uploaded.push(...await Promise.all(drawings.slice(i, i + 4).map(async a => ({ link: a.sourceLink!, drawing: a.drawing!, image: (await uploadReviewedDrawing(await flattenPackageImage(a.file), token, vip)).url, linked: false }))));
          setProgress(`მზადდება ნახაზები (${uploaded.length}/${drawings.length})...`);
        }
        await persist({ ...current.current!, catalogueDrawings: [...(current.current!.catalogueDrawings ?? []).filter(d => !uploaded.some(u => u.drawing === d.drawing)), ...uploaded] });
      }
      const selected: string[] = [];
      for (const attachment of files.filter(a => !a.drawing)) {
        await persist({ ...current.current!, originals: [...current.current!.originals.filter(f => packageFileKey(f) !== packageFileKey(attachment.file)), attachment.file], ...(attachment.sourceLink ? { sourceLinks: { ...current.current!.sourceLinks, [packageFileKey(attachment.file)]: attachment.sourceLink } } : {}), interrupted: true });
        let photoUrl: string | undefined;
        if (/^image\//.test(attachment.file.type) || /\.(png|jpe?g|webp)$/i.test(attachment.file.name)) {
          setProgress("მზადდება სურათები...");
          photoUrl = (await uploadReviewedDrawing(await flattenPackageImage(attachment.file), await user.getIdToken(), current.current!.stored.draft.project.visibility === "vip")).url;
        }
        for (const { part, enabled } of attachment.parts) {
          if (controller.signal.aborted) throw new Error("წაკითხვა შეჩერებულია.");
          const { source } = await api({ action: "stage", id: value.id, source: { ...part, ...(photoUrl ? { photoUrl } : {}) } });
          await persist({ ...current.current!, sources: [...current.current!.sources.filter(s => s.partId !== source.partId), source], sourceFiles: { ...current.current!.sourceFiles, [source.partId]: packageFileKey(attachment.file) }, interrupted: true });
          if (enabled) selected.push(source.id);
        }
        await persist({ ...current.current!, preparedKeys: [...new Set([...(current.current!.preparedKeys ?? []), packageFileKey(attachment.file)])] });
      }
      value = current.current!; await persist({ ...value, interrupted: true }); setProgress("ფიქრობს...");
      while (more && !controller.signal.aborted) {
        const response = await fetch("/api/admin/assistant", { method: "POST", headers: { authorization: `Bearer ${await user.getIdToken()}`, "content-type": "application/json" }, signal: controller.signal,
          body: JSON.stringify({ action: "turn", id: value.id, updateTime: value.stored.updateTime, history: value.messages, text: continuation ? "" : question, sourceIds: continuation ? [] : selected, continuation, nonce: crypto.randomUUID() }) });
        more = false; let checkpoint = false;
        await readEvents(response, async event => {
          if (event.type === "progress") setProgress(event.message.replace(/\s*·\s*\d+\s*წმ$/, "") + "...");
          if (event.type === "work") setWork(old => old.some(step => step.id === event.id) ? old.map(step => step.id === event.id ? event : step) : [...old, event]);
          if (event.type === "message") await persist({ ...current.current!, pendingResponse: event.message, interrupted: true });
          if (event.type === "error") { if (event.ledger) await persist({ ...current.current!, ledger: event.ledger, interrupted: true }); if (event.code === "ceiling") setCeilingReached(true); if (event.code === "history") await persist({ ...current.current!, messages: [], interrupted: false }); throw new Error(event.message); }
          if (event.type === "checkpoint") {
            checkpoint = true; firstCheckpoint = true;
            if (event.continue) setWork(old => [...old.filter(step => step.id !== "proposal"), { type: "work", id: "proposal", label: "შედეგების შეჯამება", status: "working" }]);
            const pendingQuestions = !event.continue ? event.stored.draft.questions.filter(q => q.answer === null).map(q => q.question) : [];
            const reply = replyWithQuestions(event.reply, pendingQuestions);
            const retention = !!reply && selected.length > 0 && !current.current!.retentionNotified;
            value = { ...current.current!, stored: event.stored, ledger: event.ledger, messages: event.messages, pendingResponse: undefined, interrupted: false,
              ...(event.cuts ? { cuts: event.cuts } : {}),
              retentionNotified: current.current!.retentionNotified || retention,
              receipts: [...current.current!.receipts, { id: crypto.randomUUID(), usage: event.usage, cost: event.cost, unknown: false }],
              transcript: [...current.current!.transcript, ...(reply ? [{ role: "assistant" as const, text: reply + (retention ? `\n\n${FILE_RETENTION_REPLY}` : "") }] : [])] };
            await persist(value); setSubmitted(""); setAttachments([]); more = event.continue;
          }
        });
        if (!checkpoint) throw new Error("პასუხი სრულად ვერ მივიღეთ. მიღებული მონაცემები გადაამოწმეთ; ავტომატურად აღარ გამეორდება.");
        if (current.current!.cuts?.some(c => c.status === "pending")) { await finishPictures(false, controller.signal); value = current.current!; more = false; }
        continuation = true;
      }
      if (!controller.signal.aborted) await linkCatalogue();
    } catch (error) {
      setNotice(officeError(error, "წაკითხვა შეწყდა. მიღებული მონაცემები გადაამოწმეთ; ავტომატურად აღარ გამეორდება."));
      if (!firstCheckpoint) setText(question);
      if (value) {
        const latest = await api(undefined, value.id).catch(() => null);
        if (latest) {
          rememberOffice(latest.office);
          const recovered = { ...current.current!, ...latest, transcript: latest.office?.row.hasTranscript ? latest.office.transcript : current.current!.transcript, interrupted: true };
          await saveConversation(recovered).then(() => showConversation(recovered)).catch(() => {});
        }
      }
    } finally { setBusy(false); setReading(false); setProgress(""); setSubmitted(""); abort.current = null; }
  }
  /** Free and deterministic: after a turn has proposed apartments, the server
   * re-reads the catalogue and links each uploaded drawing to its apartments.
   * Pending drawings wait across turns until a board exists. */
  async function linkCatalogue() {
    const value = current.current, pending = value?.catalogueDrawings?.filter(d => !d.linked) ?? [];
    if (!value || !pending.length || !value.stored.draft.units.length || value.ledger.closed) return;
    setProgress("ებმება კატალოგის ნახაზები...");
    try {
      const result = await api({ action: "catalogue_drawings", id: value.id, updateTime: value.stored.updateTime, drawings: pending.map(({ link, drawing, image }) => ({ link, drawing, image })) });
      const text = result.linked ? `დეველოპერის კატალოგიდან ${result.linked} ბინას საკუთარი ნახაზი მიება. ნახაზები პროექტის სურათებშია.` : "კატალოგის ნახაზები ბინებს ვერ მიება: ნომრები ან ფართობები არ ემთხვევა. საჭიროების შემთხვევაში ნახაზები ფაილით დაამატეთ.";
      await persist({ ...current.current!, stored: result.stored, catalogueDrawings: (current.current!.catalogueDrawings ?? []).map(d => pending.some(p => p.drawing === d.drawing) ? { ...d, linked: true } : d), transcript: [...current.current!.transcript, { role: "assistant", text }] });
    } catch (error) { setNotice(officeError(error, "კატალოგის ნახაზები ჯერ ვერ მიება. შემდეგი შეტყობინების შემდეგ კვლავ ვცდით.")); }
  }
  async function finishPictures(skip: boolean, signal?: AbortSignal) {
    if (!current.current || !user) return;
    const synced = await api({ action: "cut_sync", id: current.current.id, history: current.current.messages });
    await persist({ ...current.current, ...synced });
    for (const cut of current.current!.cuts ?? []) {
      if (cut.status !== "pending") continue;
      if (signal?.aborted) throw new Error("სურათების მომზადება შეჩერებულია. ავტომატურად აღარ გაგრძელდება.");
      const step = { type: "work" as const, id: `cut:${cut.id}`, label: `${cut.name} · გვერდი ${cut.page}: სურათის მომზადება`, status: "working" as const };
      setWork(old => [...old.filter(s => s.id !== step.id), step]); setProgress("მზადდება არჩეული სურათები...");
      let upload = current.current!.localCuts?.[cut.id]?.upload, recover = false;
      if (!skip && !upload) {
        const originalKey = current.current!.sourceFiles?.[cut.sourcePartId];
        const candidates = current.current!.originals.filter(f => originalKey ? packageFileKey(f) === originalKey : f.name === cut.name);
        let file = current.current!.localCuts?.[cut.id]?.file;
        if (!file) {
          if (candidates.length !== 1) throw new Error(`${cut.name}: საწყისი PDF ამ მოწყობილობაზე ვერ მოიძებნა. სურათი გამოტოვეთ და ფაილი კვლავ დაამატეთ.`);
          file = await renderPictureCut(candidates[0], cut.page, cut.input.box, cut.input.purpose);
          await persist({ ...current.current!, localCuts: { ...current.current!.localCuts, [cut.id]: { file } } });
        }
        const ticket = await api({ action: "cut_ticket", id: current.current!.id, cutId: cut.id, updateTime: current.current!.stored.updateTime });
        if (ticket.found) recover = true;
        else {
          if (signal?.aborted) throw new Error("სურათის ატვირთვა არ დაწყებულა.");
          const uploaded = await putFile(file, ticket.ticket, () => {}, signal);
          if (!uploaded.receipt) throw new Error("სურათის ატვირთვის პასუხი ვერ დადასტურდა. მიღებული სურათი გადაამოწმეთ; ავტომატურად აღარ გამეორდება.");
          upload = uploaded.receipt;
          await persist({ ...current.current!, localCuts: { ...current.current!.localCuts, [cut.id]: { file, upload } } });
        }
      }
      if (signal?.aborted) throw new Error("სურათების მომზადება შეჩერებულია. მიღებული სურათი შენარჩუნებულია.");
      const result = await api({ action: "cut_finish", id: current.current!.id, cutId: cut.id, updateTime: current.current!.stored.updateTime, history: current.current!.messages, ...(skip ? { skip: true } : recover ? { recover: true } : { upload }) });
      await persist({ ...current.current!, ...result, interrupted: false });
      if (!skip && result.cuts.find((c: { id: string; status: string }) => c.id === cut.id)?.status !== "applied") throw new Error("სურათი შეთავაზებას ვერ დაემატა. მიღებული მონაცემები გადაამოწმეთ; უკეთესი სურათი ჩატში სთხოვეთ.");
      setWork(old => old.map(s => s.id === step.id ? { ...s, label: `${cut.name} · გვერდი ${cut.page}: ${skip ? "გამოტოვებულია" : "სურათი მზადაა"}`, status: "done" } : s));
    }
    const cleanup = await api({ action: "cut_cleanup", id: current.current!.id });
    await persist({ ...current.current!, transcript: [...current.current!.transcript, { role: "assistant", text: skip ? "სურათები გამოტოვებულია. უკეთესი სურათი ჩატში სთხოვეთ." : `არჩეული სურათები შეთავაზებაშია.${current.current!.stored.draft.drawingConfirmations.some(f => !f.confirmed) ? " ნახაზზე დაბეჭდილი ნომრები ცალკე დაადასტურეთ." : ""} უკეთესი სურათი ჩატში შეგიძლიათ სთხოვოთ.` }] });
    if (cleanup.failed.length) setNotice("ზოგი გამოუყენებელი სურათი ვერ წაიშალა. შემდეგ გახსნაზე კვლავ შევამოწმებთ.");
    const turnKeys = [...new Set(current.current!.cuts?.filter(c => c.turnKey && !c.recutOf && c.status === "applied").map(c => c.turnKey!) ?? [])];
    for (const turnKey of turnKeys) if (!current.current!.checks?.some(c => c.turnKey === turnKey)) await checkPictures(turnKey, false, signal);
  }
  async function checkPictures(turnKey: string, manual: boolean, signal?: AbortSignal) {
    if (!current.current || !user || signal?.aborted) return;
    setProgress("მოწმდება სურათები...");
    const value = current.current;
    // No effect or reload starts a paid check. Only the end of free cut
    // completion reaches this automatic branch, and the server consumes its
    // durable attempt before counting. The other entry is the office button.
    const response = await fetch("/api/admin/assistant", { method: "POST", headers: { authorization: `Bearer ${await user.getIdToken()}`, "content-type": "application/json" }, signal,
      body: JSON.stringify({ action: "picture_check", id: value.id, updateTime: value.stored.updateTime, turnKey, manual, history: value.messages }) });
    const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "სურათების შემოწმება ვერ დასრულდა.");
    const visible = pictureNotice(current.current!.transcript, current.current!.pictureNoticeTurns ?? [], turnKey, result.reply, result.failed);
    await persist({ ...current.current!, stored: result.stored, ledger: result.ledger, cuts: result.cuts, checks: result.checks, messages: result.messages, interrupted: false,
      receipts: [...current.current!.receipts, ...(result.usage || result.unknown ? [{ id: crypto.randomUUID(), usage: result.usage, cost: result.cost, unknown: !!result.unknown }] : [])],
      transcript: visible.transcript, pictureNoticeTurns: visible.seen });
    if (window.innerWidth < 1024) setPreview(true);
    if (result.failed) setNotice("");
    if (result.cuts.some((c: { status: string }) => c.status === "pending")) await finishPictures(false, signal);
  }
  async function retryPictureCheck(event: ReactMouseEvent<HTMLButtonElement>) {
    const turnKey = event.currentTarget.dataset.turnKey!;
    if (busy) return; setBusy(true); setReading(true); setNotice("");
    const controller = new AbortController(); abort.current = controller;
    try { await checkPictures(turnKey, true, controller.signal); }
    catch (error) { setNotice(officeError(error, "სურათების შემოწმება ვერ დასრულდა. ავტომატურად აღარ გამეორდება.")); }
    finally { setBusy(false); setReading(false); setProgress(""); abort.current = null; }
  }
  async function resumePictures(skip = false) {
    if (busy) return; setBusy(true); setReading(true); setWork([]); setNotice("");
    const controller = new AbortController(); abort.current = controller;
    try { await finishPictures(skip, controller.signal); }
    catch (error) { setNotice(officeError(error, "სურათი ვერ მომზადდა. მიღებული სურათები შენარჩუნებულია; ავტომატურად აღარ გამეორდება.")); }
    finally { setBusy(false); setReading(false); setProgress(""); abort.current = null; }
  }
  async function confirm() {
    if (!current.current || busy || !user) return;
    const review = reviewOf(current.current.stored.draft);
    if (!review.canConfirm) { setBlockers(review.missing.length ? review.missing : [{ label: "პროექტის მონაცემები გადასამოწმებელია", hint: "ჩატში დაწერეთ: გადაამოწმე შეთავაზება და გაასწორე." }]); return; }
    setBusy(true); setNotice("");
    try {
      const value = current.current, checked = await api({ action: "prepare_confirm", id: value.id, updateTime: value.stored.updateTime });
      let result = { removed: [] as string[], failed: [] as string[] };
      if (checked.stored.draft.kind === "new") {
        await publishProject(checked.prepared.project, checked.prepared.units, checked.stored.draft.fileName, user.uid, checked.stored.draft);
      } else result = await api({ action: "confirm_edit", id: value.id, updateTime: value.stored.updateTime });
      // The write has succeeded. Local storage, sharing and file cleanup are
      // separate follow-up work: none may skip refresh or invite publication
      // again. Keep a durable acknowledgement before completing the ledger.
      const replyIndex = value.transcript.length;
      const acknowledged = { ...value, ledger: { ...value.ledger, closed: true, published: true }, interrupted: false,
        transcript: [...value.transcript, { role: "assistant" as const, text: confirmationReply(value.stored.draft.slug, value.stored.draft.project.visibility, "delayed") }] };
      showConversation(acknowledged);
      let conversationFailed = false, completionFailed = false;
      try { await persist(acknowledged); } catch { conversationFailed = true; }
      if (checked.stored.draft.kind === "new") {
        try { result = await api({ action: "complete", id: value.id }); } catch { completionFailed = true; }
      }
      const refreshed = await refreshSite(user);
      const reply = confirmationReply(value.stored.draft.slug, value.stored.draft.project.visibility, refreshed);
      const completed = { ...current.current!, sources: current.current!.sources.filter(s => !result.removed.includes(s.id)),
        transcript: current.current!.transcript.map((message, index) => index === replyIndex ? { role: "assistant" as const, text: reply } : message) };
      showConversation(completed);
      try { await persist(completed); conversationFailed = false; } catch { conversationFailed = true; }
      if (completionFailed) setNotice("პროექტი დადასტურებულია. საუბრის დასრულება ვერ მოხერხდა; პროექტის ბმულზე შედეგი გადაამოწმეთ.");
      else if (conversationFailed) setNotice("პროექტი დადასტურებულია. საუბრის შენარჩუნება ან გაზიარება ვერ დასრულდა; პროექტის ბმულზე შედეგი გადაამოწმეთ.");
      else if (result.failed.length) setNotice("პროექტი დადასტურებულია. ზოგი წაკითხვის ასლის წაშლა შემდეგ გახსნაზე დასრულდება.");
      setPreview(false);
    } catch (error) { setNotice(officeError(error, "დადასტურება ვერ დასრულდა. თავიდან გადაამოწმეთ.")); } finally { setBusy(false); }
  }
  async function remove() {
    if (!deleting || busy || !user) return; setBusy(true);
    try {
      const id = deleting.id, result = await api({ action: "delete", id, updateTime: deleting.updateTime });
      await deleteConversation(id, user.uid); setRows(old => old.filter(row => row.id !== id));
      if (current.current?.id === id) newChat();
      setDeleting(null); if (result.failed.length) setNotice("საუბარი წაშლილია. ზოგი წაკითხვის ასლის წაშლა შემდეგ გახსნაზე დასრულდება.");
    } catch (error) { setNotice(officeError(error, "საუბარი ვერ წაიშალა. განაახლეთ და კვლავ სცადეთ.")); } finally { setBusy(false); }
  }
  async function configure(input: { slug?: string; visibility?: "public" | "vip" }) {
    if (!current.current || busy) return; setBusy(true); setNotice("");
    try { const value = current.current, result = await api({ action: "configure", id: value.id, updateTime: value.stored.updateTime, input }); await persist({ ...value, stored: result.stored }); }
    catch (error) { setNotice(officeError(error, "ბმული ან ფოტოების წვდომა გადასამოწმებელია. ასისტენტს შესაბამისი ფოტოები სთხოვეთ.")); } finally { setBusy(false); }
  }
  async function drawing(flag: DrawingConfirmation) {
    if (!current.current || busy) return; setBusy(true);
    try { const value = current.current, result = await api({ action: "drawing", id: value.id, updateTime: value.stored.updateTime, drawing: { image: flag.image, block: flag.block, numbers: flag.proposedNumbers, printedLabel: flag.printedLabel } }); await persist({ ...value, stored: result.stored }); }
    catch { setNotice("ნახაზის შეთავაზება შეიცვალა. თავიდან შეამოწმეთ."); } finally { setBusy(false); }
  }
  async function drawings(flags: DrawingConfirmation[], badImages: string[]) {
    if (!current.current || busy) return; setBusy(true);
    try { const value = current.current, result = await api({ action: "drawings_confirm", id: value.id, updateTime: value.stored.updateTime, drawings: flags, badImages }); await persist({ ...value, stored: result.stored }); }
    catch (error) { setNotice(officeError(error, "ნახაზების შეთავაზება შეიცვალა. თავიდან შეამოწმეთ.")); } finally { setBusy(false); }
  }
  async function removePicture(image: string) {
    if (!current.current || busy) return; setBusy(true);
    try { const value = current.current, result = await api({ action: "picture_remove", id: value.id, updateTime: value.stored.updateTime, image }); await persist({ ...value, stored: result.stored }); await api({ action: "cut_cleanup", id: value.id }); }
    catch (error) { setNotice(officeError(error, "სურათი ვერ წაიშალა. თავიდან შეამოწმეთ.")); } finally { setBusy(false); }
  }
  async function increaseLimit() {
    if (!current.current || busy) return; setBusy(true);
    try { const { ledger } = await api({ action: "limit", id: current.current.id, ceiling: Math.min(100, current.current.ledger.ceiling / 1_000_000 + 2) }); await persist({ ...current.current, ledger }); setRaise(false); setCeilingReached(false); setNotice("ზღვარი გაზრდილია. გასაგრძელებლად შეტყობინება გაგზავნეთ."); }
    catch { setNotice("ხარჯის ზღვარი ვერ შეიცვალა."); } finally { setBusy(false); }
  }
  // A published conversation stays writable: the next message continues as an edit.
  const locked = !!conversation?.ledger.closed && conversation.ledger.published !== true;
  const closed = conversation?.ledger.closed ?? false, pendingCuts = conversation?.cuts?.filter(c => c.status === "pending").length ?? 0, pending = !!conversation?.ledger.pending || pendingCuts > 0, proposal = !!conversation && hasProposal(conversation.stored.draft);
  const expired = !closed && !!conversation && readingFilesExpired(conversation.messages, conversation.sources);
  // The 2026-10-13 status test ended on "no open question left" and the office
  // still had to guess the next step. A ready proposal now says it, free.
  const readyReview = conversation && proposal && !closed && !pending && conversation.ledger.published !== true ? reviewOf(conversation.stored.draft) : null;
  const ready = !!readyReview && readyReview.canConfirm && (conversation!.stored.draft.kind === "new" || readyReview.projectChanges.length + readyReview.apartmentChanges.length > 0);
  const confirmLabel = conversation?.stored.draft.kind === "new" ? "საიტზე განთავსება" : "ცვლილებების დადასტურება";
  const retryChecks = [...new Set(conversation?.cuts?.filter(c => c.turnKey && !c.recutOf && c.status === "applied").map(c => c.turnKey!) ?? [])].filter(key => { const check = conversation?.checks?.find(c => c.turnKey === key); return !check || !check.manual && check.status !== "done"; });
  const list = <AssistantConversations rows={rows} activeId={shared?.row.id ?? conversation?.id} ownerUid={user?.uid} busy={busy || linkBusy} onNew={newChat} onOpen={id => void open(id)} onDelete={setDeleting}/>;
  const review = conversation && proposal ? <AssistantReview key={`${conversation.id}:${conversation.stored.draft.slug}`} draft={conversation.stored.draft} cuts={conversation.cuts} busy={busy || linkBusy || pending} closed={closed} published={conversation.ledger.published === true} onConfirm={() => void confirm()} onDrawing={flag => void drawing(flag)} onConfigure={input => void configure(input)} onRemove={image => void removePicture(image)} onRecut={message => { setPreview(false); void send(message); }} onDrawings={(flags, bad) => void drawings(flags, bad)} bad={conversation.badPictures ?? {}} onBad={badPictures => { if (current.current) void persist({ ...current.current, badPictures }); }}/> : null;
  return <div className="flex h-full min-h-0 text-petrol">
    <aside className="hidden w-48 shrink-0 border-r border-rule bg-surface-2 xl:w-52 lg:block">{list}</aside>
    <div className="flex min-w-0 flex-1 flex-col bg-ivory">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-rule px-4 lg:px-6"><button type="button" aria-label="საუბრების მენიუ" onClick={() => setDrawer(true)} className="rounded-lg p-2 text-petrol/70 lg:hidden"><Menu className="size-5"/></button><h1 className="min-w-0 flex-1 truncate text-sm font-medium">{shared?.row.name || conversation?.stored.draft.project.name || "ასისტენტი"}</h1><button type="button" onClick={() => setHelp(true)} className="shrink-0 rounded-full border border-rule bg-surface px-3 py-1.5 text-xs font-medium">როგორ მუშაობს</button>{proposal && <button type="button" onClick={() => setPreview(true)} className="rounded-full border border-rule bg-surface px-3 py-1.5 text-xs font-medium lg:hidden">პროექტი</button>}</header>
      <section aria-label="ჩატი" className="flex min-h-0 flex-1 flex-col" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (linkBusy) return; void addFiles(Array.from(e.dataTransfer.files)); }}>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-7 sm:px-8"><div className="mx-auto max-w-[760px] space-y-7">
          {!shared && !conversation?.transcript.length && !submitted && !notice && <div className="mx-auto mt-[min(17dvh,160px)] max-w-lg text-center"><Sparkles className="mx-auto mb-5 size-8 text-brand-600" strokeWidth={1.4}/><h2 className="font-display text-3xl font-normal">რით დაგეხმაროთ?</h2><p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-petrol/70">მომწერეთ პროექტის შესახებ ან დაამატეთ დეველოპერის ფაილები.</p><div className="mt-7 flex flex-wrap justify-center gap-2">{suggestions.map(s => <button type="button" key={s} disabled={busy || closed} onClick={() => { setText(s); composer.current?.focus(); }} className="rounded-full border border-rule bg-surface px-3 py-2 text-xs text-petrol/80 hover:border-brand-600/40 disabled:opacity-50">{s}</button>)}</div></div>}
          {shared && <p className="text-sm leading-relaxed text-petrol/70">ეს საუბარი მხოლოდ წასაკითხადაა: მას აგრძელებს მისი დამწყები. თქვენ თვითონ თუ გინდათ ამ პროექტის შეცვლა, დააჭირეთ „ახალი საუბარი“ და დაწერეთ პროექტის სახელი და რა შეიცვალოს.</p>}
          {shared && !shared.row.hasTranscript && <p className="text-sm leading-relaxed text-petrol/70">ამ ძველი საუბრის შეტყობინებები დარჩა მოწყობილობაზე, სადაც დაიწერა.</p>}
          {(shared?.transcript ?? conversation?.transcript)?.map((m, i) => { const link = m.role === "assistant" ? confirmationLink(m.text) : null; return <div key={i} className={m.role === "user" ? "ml-auto max-w-[90%] rounded-2xl border border-rule bg-surface px-5 py-4 text-sm leading-relaxed" : "max-w-full text-sm leading-7"}><p className="whitespace-pre-wrap break-words">{link?.text ?? m.text}</p>{link && <a href={link.href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-medium text-brand-700 underline underline-offset-4">{link.label}</a>}{!!m.files?.length && <p className="mt-2 break-words text-xs text-petrol/70">{m.files.join(" · ")}</p>}</div>; })}
          {submitted && <p className="ml-auto max-w-[90%] rounded-2xl border border-rule bg-surface px-5 py-4 text-sm leading-relaxed">{submitted}</p>}
          {reading ? <AssistantWorking steps={work} message={progress}/> : busy && <p role="status" className="flex items-center gap-3 text-sm text-petrol/70"><span className="size-2 animate-pulse rounded-full bg-brand-600 motion-reduce:animate-none"/>{progress || "მზადდება..."}</p>}
          {notice && <div role="status" className="space-y-3 text-sm leading-relaxed text-petrol/80"><p>{notice}</p>{ceilingReached && <button type="button" disabled={busy || closed || (conversation?.ledger.ceiling ?? 0) >= 100_000_000} onClick={() => setRaise(true)} className="rounded-xl border border-rule bg-surface px-4 py-2 font-medium text-brand-700 disabled:opacity-50">ზღვრის გაზრდა $2-ით</button>}</div>}
          {!!conversation?.ledger.pending && !busy && <button type="button" onClick={() => void api({ action: "abandon", id: conversation!.id }).then(result => persist({ ...current.current!, ledger: result.ledger, interrupted: true })).catch(() => setNotice("წაკითხვა ჯერ შეიძლება მიმდინარეობდეს. ხუთი წუთის შემდეგ გადაამოწმეთ."))} className="rounded-xl border border-rule bg-surface px-4 py-3 text-left text-sm text-petrol/80">შეწყვეტილი წაკითხვის გადამოწმება</button>}
          {pendingCuts > 0 && !busy && !closed && <div className="space-y-3 rounded-xl border border-rule bg-surface p-4 text-sm text-petrol/80"><p>მოსამზადებელი სურათები: {pendingCuts}. დასრულება ახალ წაკითხვას არ იწყებს.</p><div className="flex flex-wrap gap-3"><button type="button" onClick={() => void resumePictures()} className="rounded-lg border border-rule px-3 py-2 font-medium">სურათების მომზადება</button><button type="button" onClick={() => void resumePictures(true)} className="rounded-lg px-3 py-2">სურათების გამოტოვება</button></div></div>}
          {ready && !shared && !busy && !reading && <div role="status" className="space-y-3 rounded-xl border border-brand-600/40 bg-surface p-4 text-sm leading-relaxed text-petrol/90"><p>ყველაფერი მზადაა. გადახედეთ ცვლილებებს და დააჭირეთ „{confirmLabel}“<span className="hidden lg:inline"> (მარჯვნივ, ბოლოში)</span>.</p><button type="button" onClick={() => setPreview(true)} className="rounded-xl bg-brand-600 px-4 py-2 font-medium text-on-brand lg:hidden">გადახედვა და დადასტურება</button></div>}
          <div ref={bottom}/>
          {!busy && !closed && !pending && retryChecks.map(key => <div key={key} className="space-y-2 text-sm text-petrol/80"><p>{"შემოწმება ჯერ არ დასრულებულა."}</p><button type="button" data-turn-key={key} onClick={retryPictureCheck} className="rounded-xl border border-rule bg-surface px-4 py-3">სურათების შემოწმება</button></div>)}
        </div></div>
        {!shared && <div className="mx-auto w-full max-w-[808px] shrink-0 px-4 pt-2 pb-4 sm:px-6 sm:pb-6">
          <div className="rounded-2xl border border-rule bg-surface p-3 shadow-sm">
            {expired && <p role="status" className="mb-3 rounded-xl bg-surface-2 px-3 py-2 text-sm leading-relaxed text-petrol/80">{EXPIRED_READING_REPLY}</p>}
            {linkUrl && user && <AssistantLinks key={user.uid + linkUrl} url={linkUrl} token={linkToken} pictures={conversation?.stored.draft.kind !== "edit" && conversation?.ledger.published !== true} onAttach={(file, sourceLink, drawing) => addFiles([file], sourceLink, drawing)} onBusy={setLinkBusy} onClose={() => { /* Emin, 2026-10-15: a closed or refused link stayed unresolved, so every send reopened its picker and the chat looked frozen. Closing it releases the message. */ for (const u of attachmentLinksIn(linkUrl)) { consumedLinks.current.add(u); if (!linkNames.current.has(u)) linkNames.current.set(u, []); } setLinkUrl(""); }} onConsumed={(url, name) => { consumedLinks.current.add(url); const previous = linkNames.current.get(url) ?? []; linkNames.current.set(url, name ? [...new Set([...previous, name])] : previous); }} onDone={() => { setText(old => replaceAttachmentLinks(old, linkNames.current)); setLinkUrl(""); setLinkDone(true); composer.current?.focus(); }}/>}
            {linkDone && !linkUrl && !!attachments.length && <p role="status" className="mb-2 px-1 text-xs leading-relaxed text-petrol/80">ფაილები დაემატა. დაწერეთ, რა გნებავთ (მაგალითად „ახალი პროექტი“), და გააგზავნეთ.</p>}
            {!linkUrl && attachmentLinksIn(text).length > 0 && <button type="button" disabled={busy || locked || pending} onClick={() => setLinkUrl(attachmentLinksIn(text).join("\n"))} className="mb-3 rounded-lg border border-rule px-3 py-2 text-xs text-petrol/80">ბმულების ფაილები</button>}
            {!!attachments.length && <div className="mb-3 flex flex-wrap gap-2">{attachments.some(a => a.drawing) && <div className="flex items-center rounded-xl border border-rule bg-surface-2 text-xs"><span className="px-3 py-2">კატალოგის ნახაზები · {attachments.filter(a => a.drawing).length}</span><button type="button" aria-label="კატალოგის ნახაზები: მოცილება" disabled={busy} onClick={() => setAttachments(old => old.filter(item => !item.drawing))} className="p-2 text-petrol/70"><X className="size-3.5"/></button></div>}{attachments.filter(a => !a.drawing).map(a => <div key={packageFileKey(a.file)} className="flex max-w-full items-start rounded-xl border border-rule bg-surface-2 text-xs"><details className="min-w-0"><summary className="max-w-56 cursor-pointer list-none truncate px-3 py-2">{a.file.name}</summary><div className="max-h-40 max-w-64 space-y-2 overflow-auto border-t border-rule p-3">{a.parts.map(({ part, enabled }, index) => <label key={part.id} className="flex items-start gap-2 text-petrol/80"><input type="checkbox" checked={enabled} disabled={busy} onChange={e => setAttachments(old => old.map(item => item === a ? { ...item, parts: item.parts.map((p, i) => i === index ? { ...p, enabled: e.target.checked } : p) } : item))}/><span className="break-words">{part.kind === "text" ? part.name : `გვერდი ${part.page}`}</span></label>)}</div></details><button type="button" aria-label={`${a.file.name}: მოცილება`} disabled={busy} onClick={() => setAttachments(old => old.filter(item => item !== a))} className="p-2 text-petrol/70"><X className="size-3.5"/></button></div>)}</div>}
            <textarea ref={composer} aria-label="შეტყობინება" value={text} onChange={e => setText(e.target.value)} onPaste={e => { const urls = attachmentLinksIn(e.clipboardData.getData("text/plain")); if (urls.length && !busy && !locked && !pending) setLinkUrl(urls.join("\n")); }} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} disabled={busy || linkBusy || locked || pending} placeholder={conversation?.ledger.published ? "ცვლილება გნებავთ? დაწერეთ აქ..." : "დაწერეთ..."} rows={2} className="max-h-40 w-full resize-none bg-transparent px-2 py-1 text-sm leading-relaxed outline-none disabled:opacity-50"/>
            <div className="mt-1 flex items-center gap-3"><input ref={input} type="file" multiple accept=".pdf,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.webp,.mp4,.mov,.webm" className="hidden" onChange={e => void addFiles(Array.from(e.target.files ?? []))}/><button type="button" aria-label="ფაილების დამატება" onClick={() => input.current?.click()} disabled={busy || linkBusy || locked || pending} className="rounded-lg p-2 text-petrol/70 hover:bg-surface-2 disabled:opacity-50"><Paperclip className="size-5"/></button><span title={conversation?.ledger.reserved ? `დაზუსტებამდე დაკავებულია ${money(conversation.ledger.reserved)}` : `საუბრის ზღვარი ${money(conversation?.ledger.ceiling ?? 4_000_000)}`} className="text-xs tabular-nums text-petrol/70">{(conversation?.ledger.reserved ?? 0) > 0 ? `≤ ${money(conversation!.ledger.spent + conversation!.ledger.reserved)}` : money(conversation?.ledger.spent ?? 0)}</span><button type="button" aria-label={reading ? "შეჩერება" : "გაგზავნა"} onClick={() => reading ? abort.current?.abort() : void send()} disabled={reading ? false : busy || linkBusy || locked || pending || (!text.trim() && !attachments.some(a => a.parts.some(p => p.enabled)))} className="ml-auto flex size-9 items-center justify-center rounded-xl bg-brand-600 text-on-brand disabled:opacity-40">{reading ? <Square className="size-4"/> : <ArrowUp className="size-5"/>}</button></div>
          </div>
        </div>}
      </section>
    </div>
    {proposal && <aside className="hidden h-full min-h-0 w-[340px] shrink-0 overflow-hidden border-l border-rule motion-safe:animate-[preview-in_220ms_ease-out] lg:block xl:w-[520px]">{review}</aside>}
    <AssistantDialog open={help} title="როგორ მუშაობს" onClose={() => setHelp(false)} large><AssistantHelp/></AssistantDialog>
    <AssistantDialog open={drawer} title="საუბრები" onClose={() => setDrawer(false)}><div className="h-[65dvh]">{list}</div></AssistantDialog>
    <AssistantDialog open={preview && proposal} title="პროექტი" onClose={() => setPreview(false)} sheet><div className="h-[calc(90dvh-65px)]">{preview ? review : null}</div></AssistantDialog>
    <AssistantDialog open={!!deleting} title="საუბრის წაშლა" onClose={() => { if (!busy) setDeleting(null); }}><p className="text-sm leading-relaxed text-petrol/80">საუბარი და შეთავაზება წაიშლება. საიტზე არაფერი შეიცვლება.</p><div className="mt-6 flex justify-end gap-2"><button type="button" disabled={busy} onClick={() => setDeleting(null)} className="rounded-xl border border-rule px-4 py-2 text-sm">გაუქმება</button><button type="button" disabled={busy} onClick={() => void remove()} className="rounded-xl bg-danger px-4 py-2 text-sm font-medium text-on-brand disabled:opacity-50">წაშლა</button></div></AssistantDialog>
    <AssistantDialog open={!!blockers} title="დასასრულებელია" onClose={() => setBlockers(null)}><ul className="space-y-3 text-sm leading-relaxed text-petrol/90">{blockers?.map(p => <li key={p.label}><span className="font-medium">{p.label}.</span> <span className="text-petrol/80">{p.hint}</span></li>)}</ul><button type="button" onClick={() => { setBlockers(null); setPreview(false); composer.current?.focus(); }} className="mt-5 rounded-xl border border-rule px-4 py-2 text-sm">ჩატში დაბრუნება</button></AssistantDialog>
    <AssistantDialog open={raise} title="ხარჯის ზღვრის გაზრდა" onClose={() => { if (!busy) setRaise(false); }}><p className="text-sm leading-relaxed text-petrol/80">საუბრის ზღვარი {money(conversation?.ledger.ceiling ?? 0)}-დან {money(Math.min(100_000_000, (conversation?.ledger.ceiling ?? 0) + 2_000_000))}-მდე გაიზრდება. გავზარდოთ?</p><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setRaise(false)} disabled={busy} className="rounded-xl border border-rule px-4 py-2 text-sm">გაუქმება</button><button type="button" onClick={() => void increaseLimit()} disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-on-brand disabled:opacity-50">ზღვრის გაზრდა</button></div></AssistantDialog>
  </div>;
}
