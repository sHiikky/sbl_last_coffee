from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from pathlib import Path

OUT = Path(r"F:\РАБОТА\SBL_COFFEE\Материалы для издателя\Публикация SBL coffee — список и статусы.docx")
OUT.parent.mkdir(parents=True, exist_ok=True)

doc = Document()
sec = doc.sections[0]
sec.top_margin = Inches(.7); sec.bottom_margin = Inches(.7)
sec.left_margin = Inches(.8); sec.right_margin = Inches(.8)

for style_name in ['Normal', 'Title', 'Heading 1', 'Heading 2']:
    st = doc.styles[style_name]
    st.font.name = 'Times New Roman'
    st._element.rPr.rFonts.set(qn('w:eastAsia'), 'Times New Roman')
    st.font.color.rgb = RGBColor(0, 0, 0)
doc.styles['Normal'].font.size = Pt(11)
doc.styles['Normal'].paragraph_format.space_after = Pt(5)
doc.styles['Normal'].paragraph_format.line_spacing = 1.08
doc.styles['Title'].font.size = Pt(16)
doc.styles['Title'].font.bold = True
doc.styles['Title'].paragraph_format.space_after = Pt(4)
doc.styles['Heading 1'].font.size = Pt(12)
doc.styles['Heading 1'].font.bold = True
doc.styles['Heading 1'].paragraph_format.space_before = Pt(12)
doc.styles['Heading 1'].paragraph_format.space_after = Pt(5)
doc.styles['Heading 2'].font.size = Pt(12)
doc.styles['Heading 2'].font.bold = True

def shade(cell, fill):
    pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd'); shd.set(qn('w:fill'), fill); pr.append(shd)

def set_cell(cell, text, bold=False):
    cell.text = ''
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(1)
    r = p.add_run(text); r.bold = bold; r.font.name = 'Times New Roman'; r.font.size = Pt(10)
    r._element.rPr.rFonts.set(qn('w:eastAsia'), 'Times New Roman')
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER

def status_table(rows):
    for topic, status, details in rows:
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Inches(.12)
        p.paragraph_format.first_line_indent = Inches(-.12)
        p.paragraph_format.space_after = Pt(1)
        r = p.add_run('— ' + topic + ' — ' + status)
        r.bold = True
        p = doc.add_paragraph(details)
        p.paragraph_format.left_indent = Inches(.28)
        p.paragraph_format.space_after = Pt(6)

def bullet(text):
    p = doc.add_paragraph(style='List Bullet'); p.paragraph_format.space_after = Pt(3); p.add_run(text)

p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.LEFT; p.paragraph_format.space_after=Pt(3)
r=p.add_run('SBL coffee — материалы для публикации'); r.bold=True; r.font.name='Times New Roman'; r.font.size=Pt(16); r.font.color.rgb=RGBColor(0,0,0)
p=doc.add_paragraph(); r=p.add_run('Сводка требований издателя и текущих статусов'); r.bold=True
p=doc.add_paragraph('Рабочий документ для передачи между командой SBL coffee и издателем. Состояние исходников и подготовленных материалов указано на 2 декабря 2026 года. Статусы «готово» означают наличие материала или реализации; перед отправкой всё равно нужно проверить именно финальную сборку и заполнить кабинеты магазинов.')

doc.add_heading('1. Исходный код и сборка', level=1)
status_table([
('Исходный код','Готово с оговоркой','Репозиторий: https://github.com/sHiikky/sbl_last_coffee, ветка main. Перед сборкой нужно зафиксировать актуальный согласованный коммит: после опубликованного коммита локально появлялись новые правки. Ссылка на репозиторий не заменяет сверку коммита, из которого собирают релиз.'),
('Технологии и идентификаторы','Готово','React Native и Expo SDK 58. Bundle ID / Android package: com.shikky.sbl. Установка зависимостей: npm ci.'),
('iOS сборка','Делает издатель','Издатель собирает и подписывает iOS своей командой и аккаунтом Apple Developer. У SBL нет доступа к аккаунту издателя; его сертификаты и provisioning profile устанавливает издатель.'),
('Android AAB','Делает владелец проекта','Владелец собирает AAB через Expo EAS и передаёт издателю для загрузки/публикации в Google Play. Уже существующий APK — тестовый, он не заменяет AAB.'),
('Production API и переменные','Подготовлено','Приложение направлено на действующий сервер SBL coffee. Для сборки клиента приватные серверные ключи не нужны. Не передавать .env с секретами; если сборщику понадобится перечень переменных, передавать только имена и безопасные публичные значения, которые реально требуются клиенту.'),
('Команды EAS','Подготовлены','Android: npx eas build -p android --profile production. iOS: npx eas build -p ios --profile ios-store. В рамках договорённости iOS команду запускает издатель, Android AAB — владелец.'),
('Иконка и заставка','Готово в коде','Иконка: assets/brand/app-icon.png, 1024×1024. Заставка и параметры указаны в app.json; логотип — assets/brand/sbl-restored-full.png.'),
('Нативные функции','Готово как описание','Камера и микрофон не используются. Геолокация запрашивается для карты кофейни. Фото профиля выбирается из медиатеки устройства. Push-модуль подключён; фактическую доставку на финальных iOS/Android сборках нужно проверить отдельно.'),
])

doc.add_heading('2. Тексты и сведения для карточек магазинов', level=1)
status_table([
('Название','Готово','SBL coffee (10 символов).'),
('Подзаголовок App Store','Готово','Кофе с собой в Томске (21 символ).'),
('Короткое описание Google Play','Готово','Кофе с собой в Томске: меню, заказ и бонусы вашей кофейни. (58 символов).'),
('Полное описание','Готово','Подготовлен текст до 4000 символов. Он описывает меню, самовывоз, оплату при получении, бонусы, избранное и историю заказов.'),
('Ключевые слова App Store','Готово','кофейня,напитки,десерты,самовывоз,бонусы,латте,матча (52 символа).'),
('Категория','Предложена','Еда и напитки / Food & Drink. Итоговый выбор и дополнительные категории устанавливает издатель в кабинете.'),
('Политика конфиденциальности','Готово, проверить URL','Юрист проверил и утвердил текст. Публичная ссылка: https://docs.google.com/document/d/e/2PACX-1vRGJ32uwJJWOkDGdlM1DEgRF-_Zq1wDCLkBs_M1pObZwPKS_rqXP8OUSJl2UHb2kG3kvvqSVEalQEbC/pub. Перед отправкой издателю открыть без авторизации.'),
('Support URL','Готово','https://31.31.207.216/coffee/support/. Страница опубликована; содержит контакты и ссылку на удаление аккаунта.'),
('Контакт App Review / правообладатель','Заполняет издатель/владелец','Издатель сообщил, что подпишет приложение своим аккаунтом. Контакт для ревью, правообладатель и copyright заполняются ответственным лицом в App Store Connect. Контакт поддержки кофейни: hello@sbleskom.ru, +7 999 499-93-24.'),
('Регионы распространения','Выбрать в кабинете','Решение по странам/регионам принимает владелец аккаунта публикации совместно с заказчиком.'),
])

doc.add_heading('3. Бонусная программа и проверка Apple', level=1)
doc.add_paragraph('Решение команды: оставить бонусы и серию посещений в приложении. В заметках для модератора объяснить, что приложение продаёт физические напитки и еду, заказ забирают в кофейне и оплачивают при получении; бонусы дают выгоду на покупки в кофейне, цифровые товары и подписки не продаются. Это позиция проекта, а не гарантия одобрения Apple. Если издатель сочтёт риск существенным, он должен сообщить конкретное основание до отправки сборки.')

doc.add_heading('4. Скриншоты и графика', level=1)
status_table([
('Скриншоты App Store','Нужно подготовить','Издатель запросил минимум 3 скриншота из финальной iOS сборки. Для iPhone 16 Pro Max — портрет 1320×2868 px. Если физического iPhone и Mac у владельца нет, попросить издателя сделать/снять экраны на своей тестовой сборке или на доступном ему устройстве и вернуть готовые файлы на согласование.'),
('Скриншоты iPad','Уточнить необходимость','Издатель ранее называл 2048×2732 px для iPad. Текущая конфигурация проекта: supportsTablet=false, поэтому сначала согласовать с издателем, нужны ли скриншоты iPad для выбранной конфигурации.'),
('Содержание кадров','Подготовлено предложение','Есть перечень экранов и подписи: меню, напиток и добавки, статус заказа, избранное, бонусная карта, карта/адрес. Брать кадры только из финальной сборки соответствующей платформы; не показывать реальные личные данные и рабочие заказы.'),
('Google Play графика','Издатель уточняет','Play feature graphic и набор скриншотов готовятся отдельно по требованиям его кабинета. Android-скриншоты нельзя выдавать за iPhone.'),
])

doc.add_heading('5. Демо-доступ и проверка приложения', level=1)
doc.add_paragraph('Тестовый аккаунт есть. Данные для входа передать издателю отдельно в закрытом сообщении или в защищённых полях App Review, а не включать в общий Word-файл. Не пересылать пароль Apple, коды подтверждения, ключи или серверные секреты.')
bullet('В приложении есть удаление аккаунта: профиль → «Удалить аккаунт и данные». Внешняя страница запроса удаления: https://31.31.207.216/coffee/account-deletion/.')
bullet('До подачи издателю нужно пройти демовход и сценарий заказа на именно той iOS сборке, которую он отправит на ревью. Серверный демовход подготовлен, но полноценный пользовательский сценарий на финальной iOS сборке документально не подтверждён.')
bullet('Убедиться, что проверяющий может пройти заказ в часы кофейни или заранее согласовать безопасный сценарий вне часов. Не заявлять, что демо-заказ доступен круглосуточно, пока это не проверено.')
bullet('Проверить удаление тестового аккаунта после ревью-сценария, включая ожидаемую обработку собственных демо-заказов.')

doc.add_heading('6. Что отправить издателю сейчас', level=1)
for t in [
'Ссылку на репозиторий и точный коммит, который команда согласовала как финальный.',
'Указать распределение сборок: iOS собирает и подписывает издатель; Android AAB собирает владелец и передаёт издателю.',
'Передать подготовленные тексты карточек и ссылки на Privacy Policy и Support URL.',
'В закрытом канале отдельно передать способ входа в тестовый аккаунт и подтвердить, когда издатель сможет проверить заказ.',
'Попросить издателя подготовить финальные скриншоты на iPhone 16 Pro Max (1320×2868) и уточнить, нужны ли кадры iPad при supportsTablet=false.',
'В заметках ревью описать физические товары, оплату при получении и роль бонусов/серии. До сборки согласовать с издателем оставление бонусов в iOS версии.',
'После получения кадров проверить читаемость, отсутствие чужих данных и соответствие финальной сборке; затем владелец/издатель заполнит остальные поля кабинетов.'
]: bullet(t)

doc.add_heading('7. Исходные материалы проекта', level=1)
doc.add_paragraph('Тексты и инструкции находятся в ОСНОВНАЯ ВЕРСИЯ/work/app-store/ и подпапке store-texts. Сводка основана на FOR_PUBLISHER.md, текстах карточки магазина и текущем PROJECT_CONTEXT.md. Состояние кода в GitHub нужно сверить с локальными изменениями перед началом сборки.')

footer=sec.footer.paragraphs[0]; footer.alignment=WD_ALIGN_PARAGRAPH.CENTER
fr=footer.add_run('SBL coffee  |  Материалы для издателя  |  2 декабря 2026'); fr.font.name='Times New Roman'; fr.font.size=Pt(9); fr.font.color.rgb=RGBColor(90,90,90)

doc.core_properties.title='SBL coffee — материалы для публикации'
doc.core_properties.subject='Требования издателя и текущие статусы публикации в App Store и Google Play'
doc.core_properties.author='SBL coffee'
doc.save(OUT)
print(OUT)
