export function createSection({ header = '', value = '', text = '', isDanger = false } = {}) {
    return { header, value, text, isDanger };
}

export function createSections(...sections) {
    return sections.filter(Boolean).map(createSection);
}

export function appendSection(sections = [], section) {
    if (!section) return [...sections];
    return [...sections, createSection(section)];
}

export function joinSections(...groups) {
    return groups.flatMap(group => {
        if (!group) return [];
        return Array.isArray(group)
            ? group.filter(Boolean).map(createSection)
            : [createSection(group)];
    });
}
