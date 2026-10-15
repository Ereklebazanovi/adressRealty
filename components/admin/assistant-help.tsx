import { LINK_COPY } from "@/lib/assistant-links";

/** Founders need the next office action in one place, without a paid chat
 * question. This stays compact on a laptop and scrolls inside the phone modal. */
export function AssistantHelp() {
  return <div className="max-h-[calc(85dvh-5rem)] overflow-y-auto pr-1 text-sm leading-relaxed text-petrol/90">
    <p className="mb-5 text-petrol/70">ასისტენტი ამზადებს შეთავაზებას. საიტზე ის მხოლოდ თქვენი დადასტურებით იცვლება.</p>
    <div className="grid gap-6 sm:grid-cols-2">
      <ol className="list-inside list-decimal space-y-3">
        <li><strong>ახალი საუბარი.</strong> ლეპტოპზე ღილაკი მარცხნივაა, ტელეფონზე გახსენით საუბრების მენიუ.</li>
        <li><strong>დაამატეთ მასალა.</strong> ჩასვით Drive-ის საქაღალდის, Google Sheets-ის ან დეველოპერის გვერდის ბმული, ან ჩააგდეთ ფაილები. აირჩიეთ მხოლოდ უახლესი ფასების სია და რამდენიმე ფოტო.</li>
        <li><strong>დაწერეთ მარტივად.</strong> მაგალითად: „ახალი პროექტი დაამატე“ ან „Cinema City-ში ბინა 406 მიუწვდომელია“. მხოლოდ სტატუსების შესაცვლელად დეველოპერის ცხრილის სქრინიც გამოდგება.</li>
        <li><strong>უპასუხეთ კითხვებს.</strong> პროექტის შემოწმებაში „პასუხის შენახვა (უფასო)“ თანხას არ ხარჯავს. პასუხს ასისტენტი შემდეგი წაკითხვისას გაითვალისწინებს; მონაცემები თავისით არ იცვლება.</li>
        <li><strong>შეამოწმეთ და დაადასტურეთ.</strong> ტელეფონზე დააჭირეთ „პროექტი“. გადაამოწმეთ „იყო → იქნება“, ბინები, ფასები და ფოტოები. ნახაზზე ბინის ნომერი მხოლოდ მისი შემოწმების შემდეგ დაადასტურეთ. ქვემოთ დააჭირეთ „საიტზე განთავსება“ ან „ცვლილებების დადასტურება“.</li>
      </ol>
      <div className="space-y-4">
        <div><h3 className="mb-2 font-semibold">ბინის სტატუსები</h3><ul className="space-y-1"><li><strong>თავისუფალი:</strong> იყიდება.</li><li><strong>დაჯავშნილი:</strong> დროებით დაჯავშნილია.</li><li><strong>გაყიდული:</strong> უკვე გაყიდულია.</li><li><strong>მიუწვდომელი:</strong> დეველოპერს ჯერ არ გამოუტანია გასაყიდად.</li></ul></div>
        <p><strong>ხარჯი:</strong> ჩვეულებრივ $1-4 თითო პროექტზე. საუბრის საწყისი ზღვარი $4-ია. საჭიროებისას ერთხელ დაადასტურეთ $2-ით გაზრდა; თუ ისევ არ ჰყოფნის, ერეკლეს მისწერეთ. წაკითხვა ავტომატურად აღარ მეორდება.</p>
        <p><strong>ვიდეოები:</strong> {LINK_COPY.video}</p>
        <p><strong>საუბრები:</strong> ახალ საუბრებს კოლეგებიც კითხულობენ; გაგრძელება მხოლოდ დამწყებს შეუძლია. ძველი საუბრები მხოლოდ მათ დამწყებს უჩანს.</p>
        <p><strong>თუ გაიჭედეთ:</strong> ერეკლეს გაუგზავნეთ სქრინი და პროექტის სახელი.</p>
      </div>
    </div>
  </div>;
}
