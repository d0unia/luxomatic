"use strict";
// Main plugin code
const PLUGIN_DATA_KEY = 'scormific-data';
const STRINGS_KEY = 'scormific-strings';
const TAGS_KEY = 'scormific-tags';
// Tag parser for [tag key=value] syntax
function parseTagsFromName(name) {
    const tagRegex = /\[([^\]]+)\]/g;
    const tags = [];
    let match;
    while ((match = tagRegex.exec(name)) !== null) {
        const tagString = match[1];
        const tag = parseTagString(tagString);
        if (tag) {
            tags.push(tag);
        }
    }
    return tags;
}
function parseTagString(tagString) {
    // Handle simple tags like [screen] or [text]
    if (!tagString.includes('=')) {
        return {
            type: tagString.trim(),
            params: {}
        };
    }
    // Handle parameterized tags like [screen id=intro] or [nav=next]
    const parts = tagString.split(/\s+/);
    const type = parts[0];
    const params = {};
    for (let i = 1; i < parts.length; i++) {
        const part = parts[i];
        if (part.includes('=')) {
            const [key, value] = part.split('=', 2);
            params[key] = value;
        }
    }
    // Handle direct assignment like [nav=next]
    if (type.includes('=')) {
        const [key, value] = type.split('=', 2);
        return {
            type: key,
            params: { to: value }
        };
    }
    return {
        type,
        params
    };
}
function serializeTagsToName(baseName, tags) {
    console.log('serializeTagsToName called with:', baseName, tags);
    const cleanName = baseName.replace(/\[.*?\]/g, '').trim();
    console.log('Clean name:', cleanName);
    const tagStrings = tags.map(tag => {
        if (Object.keys(tag.params).length === 0) {
            return `[${tag.type}]`;
        }
        // Handle simple value parameter like [nav=next]
        if (tag.params.value && Object.keys(tag.params).length === 1) {
            return `[${tag.type}=${tag.params.value}]`;
        }
        // Handle complex parameters like [screen id=intro type=content]
        const paramStrings = Object.entries(tag.params)
            .map(([key, value]) => `${key}=${value}`)
            .join(' ');
        return `[${tag.type} ${paramStrings}]`;
    });
    console.log('Tag strings:', tagStrings);
    const result = `${cleanName} ${tagStrings.join(' ')}`.trim();
    console.log('Final serialized name:', result);
    return result;
}
function addTagToNode(node, tag) {
    const currentTags = parseTagsFromName(node.name);
    // Remove existing tag of same type
    const filteredTags = currentTags.filter(t => t.type !== tag.type);
    filteredTags.push(tag);
    node.name = serializeTagsToName(node.name, filteredTags);
    // Store tag data in plugin data
    const existingTagData = node.getPluginData(TAGS_KEY);
    const tagData = existingTagData ? JSON.parse(existingTagData) : [];
    const updatedTagData = tagData.filter((t) => t.type !== tag.type);
    updatedTagData.push(tag);
    node.setPluginData(TAGS_KEY, JSON.stringify(updatedTagData));
}
function getNodeTags(node) {
    // First try to get from plugin data (more reliable)
    const tagData = node.getPluginData(TAGS_KEY);
    if (tagData) {
        return JSON.parse(tagData);
    }
    // Fallback to parsing from name
    return parseTagsFromName(node.name);
}
function getAllTaggedNodes() {
    const taggedNodes = [];
    function traverse(node) {
        if ('name' in node) {
            const tags = getNodeTags(node);
            if (tags.length > 0) {
                taggedNodes.push({
                    id: node.id,
                    name: node.name,
                    tags,
                    nodeType: node.type
                });
            }
        }
        if ('children' in node) {
            node.children.forEach(traverse);
        }
    }
    figma.currentPage.children.forEach(traverse);
    return taggedNodes;
}
function sendCurrentSelection() {
    const selection = figma.currentPage.selection;
    console.log('Selection changed:', selection.length, selection.map(n => n.type));
    if (selection.length === 1) {
        const node = selection[0];
        // Only work with nodes that have names (most visual nodes)
        if ('name' in node) {
            const appliedTags = parseTagsFromName(node.name).map(tag => serializeTag(tag));
            console.log('Sending selection data:', node.name, appliedTags);
            figma.ui.postMessage({
                type: 'selection-changed',
                data: {
                    selection: {
                        id: node.id,
                        name: node.name,
                        type: node.type
                    },
                    appliedTags
                }
            });
            return;
        }
    }
    console.log('Sending empty selection');
    figma.ui.postMessage({
        type: 'selection-changed',
        data: {
            selection: null,
            appliedTags: []
        }
    });
}
function applyTagToNode(node, tagSyntax) {
    console.log('🎯 applyTagToNode called with node:', node.name, 'syntax:', tagSyntax);
    const existingTags = parseTagsFromName(node.name);
    console.log('📝 Existing tags found:', existingTags);
    const newTag = parseTagSyntax(tagSyntax);
    console.log('🆕 Parsed new tag:', newTag);
    if (!newTag) {
        console.error('❌ Failed to parse tag syntax:', tagSyntax);
        return;
    }
    console.log('✅ Tag parsed successfully, proceeding with application');
    // Check if tag of this type already exists
    const existingIndex = existingTags.findIndex(t => t.type === newTag.type);
    if (existingIndex >= 0) {
        // Replace existing tag
        console.log('🔄 Replacing existing tag at index:', existingIndex);
        existingTags[existingIndex] = newTag;
    }
    else {
        // Add new tag
        console.log('➕ Adding new tag');
        existingTags.push(newTag);
    }
    console.log('📦 Final tag list:', existingTags);
    // Update node name
    const newName = serializeTagsToName(node.name, existingTags);
    console.log('🏷️ Updating node name from:', node.name, 'to:', newName);
    try {
        const oldName = node.name;
        node.name = newName;
        console.log('✅ Successfully changed node name from:', oldName, 'to:', node.name);
    }
    catch (error) {
        console.error('❌ Failed to update node name:', error);
        throw error;
    }
    // Store in plugin data for reliability
    node.setPluginData(TAGS_KEY, JSON.stringify(existingTags));
    console.log('💾 Stored tag data in plugin data');
    console.log('🎉 Tag application completed successfully');
}
function removeTagFromNode(node, tagSyntax) {
    const existingTags = parseTagsFromName(node.name);
    const tagToRemove = parseTagSyntax(tagSyntax);
    if (tagToRemove) {
        const filteredTags = existingTags.filter(t => !tagsEqual(t, tagToRemove));
        node.name = serializeTagsToName(node.name, filteredTags);
        node.setPluginData(TAGS_KEY, JSON.stringify(filteredTags));
    }
}
function parseTagSyntax(syntax) {
    console.log('parseTagSyntax called with:', syntax);
    // Parse [tag=value] or [tag key=value] syntax
    const match = syntax.match(/^\[([^\]]+)\]$/);
    if (!match) {
        console.warn('Tag syntax does not match pattern:', syntax);
        return null;
    }
    const content = match[1];
    console.log('Tag content:', content);
    // Handle space-separated parameters like [screen id=intro]
    if (content.includes(' ')) {
        const spaceParts = content.split(' ');
        const type = spaceParts[0].trim();
        const params = {};
        for (let i = 1; i < spaceParts.length; i++) {
            const paramPart = spaceParts[i];
            if (paramPart.includes('=')) {
                const [key, value] = paramPart.split('=', 2);
                params[key.trim()] = value.trim();
            }
        }
        console.log('Parsed space-separated tag:', { type, params });
        return { type, params };
    }
    // Handle simple key=value like [screen=intro]
    const parts = content.split(/[=:]/);
    if (parts.length === 1) {
        // Simple tag like [screen]
        const result = { type: parts[0].trim(), params: {} };
        console.log('Parsed simple tag:', result);
        return result;
    }
    else if (parts.length === 2) {
        // Tag with value like [screen=intro] or [nav=next]
        const [type, value] = parts;
        const result = {
            type: type.trim(),
            params: { value: value.trim() }
        };
        console.log('Parsed key=value tag:', result);
        return result;
    }
    console.warn('Could not parse tag syntax:', syntax);
    return null;
}
function serializeTag(tag) {
    if (Object.keys(tag.params).length === 0) {
        return `[${tag.type}]`;
    }
    const paramEntries = Object.entries(tag.params);
    if (paramEntries.length === 1 && paramEntries[0][0] === 'value') {
        return `[${tag.type}=${paramEntries[0][1]}]`;
    }
    const paramString = paramEntries.map(([key, value]) => `${key}=${value}`).join(' ');
    return `[${tag.type} ${paramString}]`;
}
function tagsEqual(tag1, tag2) {
    if (tag1.type !== tag2.type)
        return false;
    const keys1 = Object.keys(tag1.params).sort();
    const keys2 = Object.keys(tag2.params).sort();
    if (keys1.length !== keys2.length)
        return false;
    return keys1.every(key => tag1.params[key] === tag2.params[key]);
}
// Type guard to check if a value is a Paint array and not figma.mixed
function isPaintArray(value) {
    return Array.isArray(value);
}
// String key generation and management
function generateStringKey(text, context = '') {
    const cleanText = text.toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .replace(/\s+/g, '_')
        .substring(0, 30);
    const contextPrefix = context ? `${context}_` : '';
    return `${contextPrefix}${cleanText}`;
}
function addToStrings(key, value) {
    const strings = figma.root.getPluginData(STRINGS_KEY);
    const stringsObj = strings ? JSON.parse(strings) : {};
    stringsObj[key] = value;
    figma.root.setPluginData(STRINGS_KEY, JSON.stringify(stringsObj));
}
function getAllStrings() {
    const strings = figma.root.getPluginData(STRINGS_KEY);
    return strings ? JSON.parse(strings) : {};
}
// Store plugin data on nodes
function setScreenData(node, data) {
    node.setPluginData(PLUGIN_DATA_KEY, JSON.stringify(data));
}
function getScreenData(node) {
    const data = node.getPluginData(PLUGIN_DATA_KEY);
    return data ? JSON.parse(data) : null;
}
function getAllScreens() {
    const screens = [];
    function traverse(node) {
        if (node.type === 'FRAME') {
            const data = getScreenData(node);
            if (data) {
                screens.push({ node: node, data });
            }
        }
        if ('children' in node) {
            node.children.forEach(traverse);
        }
    }
    figma.currentPage.children.forEach(traverse);
    return screens;
}
function getFrameLayers(frame) {
    const layers = [];
    function traverseLayers(node, depth = 0) {
        if (depth > 0) { // Skip the frame itself
            layers.push(getLayerContent(node));
        }
        if ('children' in node) {
            node.children.forEach(child => traverseLayers(child, depth + 1));
        }
    }
    traverseLayers(frame);
    return layers;
}
function setLayerAnimation(node, animation) {
    node.setPluginData('scormific-animation', JSON.stringify(animation));
}
function setLayerInteraction(node, interaction) {
    node.setPluginData('scormific-interaction', JSON.stringify(interaction));
}
function getLayerType(node) {
    switch (node.type) {
        case 'TEXT':
            return 'text';
        case 'RECTANGLE':
        case 'ELLIPSE':
        case 'POLYGON':
        case 'STAR':
        case 'VECTOR':
            // Check if it's styled like a button
            if (node.name.toLowerCase().includes('button') ||
                node.name.toLowerCase().includes('btn') ||
                (('fills' in node && node.fills) && ('strokes' in node && node.strokes))) {
                const fills = node.fills;
                const strokes = node.strokes;
                if (isPaintArray(fills) && fills.length > 0 && isPaintArray(strokes) && strokes.length > 0) {
                    return 'button';
                }
            }
            if (node.name.toLowerCase().includes('button') ||
                node.name.toLowerCase().includes('btn')) {
                return 'button';
            }
            return 'shape';
        case 'FRAME':
        case 'COMPONENT':
        case 'INSTANCE':
            return 'frame';
        case 'GROUP':
            return 'group';
        default:
            // Check for image fills
            if ('fills' in node && node.fills) {
                const nodeFills = node.fills;
                if (isPaintArray(nodeFills) && nodeFills.length > 0) {
                    const hasImageFill = nodeFills.some((fill) => fill.type === 'IMAGE');
                    if (hasImageFill)
                        return 'image';
                }
            }
            return 'shape';
    }
}
function extractContent(node) {
    if (node.type === 'TEXT') {
        const textNode = node;
        const text = textNode.characters;
        // Generate string key for localization
        const stringKey = generateStringKey(text, 'text');
        addToStrings(stringKey, text);
        return `t:${stringKey}`;
    }
    // Check for image fills
    if ('fills' in node && node.fills) {
        const nodeFills = node.fills;
        if (isPaintArray(nodeFills) && nodeFills.length > 0) {
            const imageFill = nodeFills.find((fill) => fill.type === 'IMAGE');
            if (imageFill) {
                return {
                    src: `asset_${node.id}`,
                    alt: node.name
                };
            }
        }
    }
    return undefined;
}
function extractStyles(node) {
    var _a;
    const style = {
        x: node.x,
        y: node.y,
        width: node.width,
        height: node.height,
        opacity: 'opacity' in node ? node.opacity : undefined,
        rotation: 'rotation' in node ? node.rotation : undefined
    };
    // Extract fills, strokes, effects if available
    if ('fills' in node && node.fills && Array.isArray(node.fills)) {
        style.fills = node.fills;
    }
    if ('strokes' in node && node.strokes && Array.isArray(node.strokes)) {
        style.strokes = node.strokes;
    }
    if ('effects' in node) {
        style.effects = node.effects;
    }
    // Extract text-specific styles
    if (node.type === 'TEXT') {
        const textNode = node;
        style.fontSize = textNode.fontSize;
        style.fontFamily = textNode.fontName ? textNode.fontName.family : undefined;
        style.fontWeight = textNode.fontName ? textNode.fontName.style === 'Bold' ? 700 : 400 : undefined;
        style.textAlign = (_a = textNode.textAlignHorizontal) === null || _a === void 0 ? void 0 : _a.toLowerCase();
        style.letterSpacing = textNode.letterSpacing !== figma.mixed ? textNode.letterSpacing.value : undefined;
        style.lineHeight = textNode.lineHeight !== figma.mixed ?
            (typeof textNode.lineHeight === 'object' ?
                ('value' in textNode.lineHeight ? textNode.lineHeight.value : undefined) :
                textNode.lineHeight) :
            undefined;
        // Extract text color from fills
        if (textNode.fills && isPaintArray(textNode.fills) && textNode.fills.length > 0) {
            const fill = textNode.fills[0];
            if (fill.type === 'SOLID') {
                const { r, g, b } = fill.color;
                style.textColor = `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
            }
        }
    }
    return style;
}
function getLayerContent(node) {
    const layer = {
        id: node.id,
        name: node.name,
        type: getLayerType(node),
        content: extractContent(node),
        style: extractStyles(node),
        animation: getLayerAnimation(node),
        interaction: getLayerInteraction(node)
    };
    return layer;
}
function getLayerAnimation(node) {
    const animationData = node.getPluginData('scormific-animation');
    return animationData ? JSON.parse(animationData) : undefined;
}
function getLayerInteraction(node) {
    const interactionData = node.getPluginData('scormific-interaction');
    return interactionData ? JSON.parse(interactionData) : undefined;
}
function extractQuizFeedback(frame) {
    const feedback = {};
    function searchForFeedback(node) {
        if (node.type === 'TEXT') {
            const textNode = node;
            const text = textNode.characters.toLowerCase();
            const nodeName = node.name.toLowerCase();
            // Look for feedback indicators in text content or layer names
            if (text.includes('correct') || text.includes('right') || text.includes('good') ||
                nodeName.includes('correct') || nodeName.includes('feedback_correct')) {
                const stringKey = generateStringKey(textNode.characters, 'feedback_correct');
                addToStrings(stringKey, textNode.characters);
                feedback.correct = `t:${stringKey}`;
            }
            else if (text.includes('incorrect') || text.includes('wrong') || text.includes('try again') ||
                nodeName.includes('incorrect') || nodeName.includes('feedback_incorrect')) {
                const stringKey = generateStringKey(textNode.characters, 'feedback_incorrect');
                addToStrings(stringKey, textNode.characters);
                feedback.incorrect = `t:${stringKey}`;
            }
        }
        if ('children' in node) {
            node.children.forEach(searchForFeedback);
        }
    }
    searchForFeedback(frame);
    return feedback;
}
function generateScreenId(frameName) {
    return frameName.toLowerCase().replace(/[^a-z0-9]/g, '_');
}
// Enhanced validation system
function validateCourseStructure() {
    const issues = [];
    // Run all validation checks
    issues.push(...validateDuplicateIDs());
    issues.push(...validateScreenNavigation());
    issues.push(...validateQuizStructure());
    issues.push(...validateMissingAssets());
    issues.push(...validateTagConsistency());
    issues.push(...validateAccessibility());
    return issues;
}
function validateDuplicateIDs() {
    const issues = [];
    const taggedNodes = getAllTaggedNodes();
    const idMap = new Map();
    // Collect all IDs from tagged elements
    taggedNodes.forEach(node => {
        node.tags.forEach(tag => {
            if (tag.params.id) {
                const key = `${tag.type}:${tag.params.id}`;
                if (!idMap.has(key)) {
                    idMap.set(key, { type: tag.type, elementIds: [], names: [] });
                }
                idMap.get(key).elementIds.push(node.id);
                idMap.get(key).names.push(node.name);
            }
        });
    });
    // Check for duplicates
    idMap.forEach((data, key) => {
        if (data.elementIds.length > 1) {
            const [tagType, id] = key.split(':');
            issues.push({
                type: 'error',
                message: `Duplicate ${tagType} ID "${id}" found in: ${data.names.join(', ')}`,
                category: 'tags',
                severity: 'critical'
            });
        }
    });
    return issues;
}
function validateScreenNavigation() {
    const issues = [];
    const screens = getAllScreens();
    const taggedNodes = getAllTaggedNodes();
    // Get all screen IDs from both systems
    const legacyScreenIds = new Set(screens.map(s => s.data.id));
    const taggedScreenIds = new Set();
    taggedNodes.forEach(node => {
        const screenTag = node.tags.find(tag => tag.type === 'screen');
        if (screenTag && screenTag.params.id) {
            taggedScreenIds.add(screenTag.params.id);
        }
    });
    const allScreenIds = new Set([...legacyScreenIds, ...taggedScreenIds]);
    // Check navigation references in tagged elements
    taggedNodes.forEach(node => {
        const navTags = node.tags.filter(tag => tag.type === 'nav');
        navTags.forEach(navTag => {
            const target = navTag.params.to;
            if (target && target !== 'next' && target !== 'previous' && target !== 'exit') {
                if (!allScreenIds.has(target)) {
                    issues.push({
                        type: 'error',
                        message: `Navigation target "${target}" in "${node.name}" points to non-existent screen`,
                        elementId: node.id,
                        category: 'navigation',
                        severity: 'critical'
                    });
                }
            }
        });
    });
    // Check for screens without navigation
    const hasIncoming = new Set();
    const hasOutgoing = new Set();
    // Track navigation from tagged elements
    taggedNodes.forEach(node => {
        const screenTag = node.tags.find(tag => tag.type === 'screen');
        if (screenTag && screenTag.params.id) {
            const screenId = screenTag.params.id;
            hasOutgoing.add(screenId);
            const navTag = node.tags.find(tag => tag.type === 'nav');
            if (navTag && navTag.params.to && navTag.params.to !== 'exit') {
                hasIncoming.add(navTag.params.to);
            }
        }
    });
    // Track navigation from legacy screens
    screens.forEach(screen => {
        if (screen.data.next) {
            hasIncoming.add(screen.data.next);
            hasOutgoing.add(screen.data.id);
        }
    });
    // Check for orphaned screens
    allScreenIds.forEach(screenId => {
        const screenIdStr = String(screenId);
        if (!hasIncoming.has(screenIdStr)) {
            const isFirstScreen = Array.from(allScreenIds)[0] === screenId;
            if (!isFirstScreen) {
                issues.push({
                    type: 'warning',
                    message: `Screen "${screenIdStr}" has no incoming navigation`,
                    screenId: screenIdStr,
                    category: 'navigation',
                    severity: 'major'
                });
            }
        }
        if (!hasOutgoing.has(screenIdStr)) {
            issues.push({
                type: 'warning',
                message: `Screen "${screenIdStr}" has no outgoing navigation`,
                screenId: screenIdStr,
                category: 'navigation',
                severity: 'minor'
            });
        }
    });
    return issues;
}
function validateQuizStructure() {
    const issues = [];
    const taggedNodes = getAllTaggedNodes();
    // Find all quiz elements
    const quizElements = taggedNodes.filter(node => node.tags.some(tag => tag.type === 'quiz'));
    quizElements.forEach(quizNode => {
        const quizTag = quizNode.tags.find(tag => tag.type === 'quiz');
        if (!quizTag)
            return;
        const quizId = quizTag.params.id;
        const quizType = quizTag.params.type;
        // Find related answer elements
        const answerElements = taggedNodes.filter(node => node.tags.some(tag => tag.type === 'answer'));
        if (answerElements.length === 0) {
            issues.push({
                type: 'error',
                message: `Quiz "${quizId || quizNode.name}" has no answer options`,
                elementId: quizNode.id,
                category: 'quiz',
                severity: 'critical'
            });
        }
        else {
            // Check for correct answers
            const correctAnswers = answerElements.filter(node => node.tags.some(tag => tag.type === 'answer' && tag.params.value === 'correct'));
            if (correctAnswers.length === 0) {
                issues.push({
                    type: 'error',
                    message: `Quiz "${quizId || quizNode.name}" has no correct answers marked`,
                    elementId: quizNode.id,
                    category: 'quiz',
                    severity: 'critical'
                });
            }
            // Validate quiz type specific rules
            if (quizType === 'truefalse' && answerElements.length !== 2) {
                issues.push({
                    type: 'warning',
                    message: `True/False quiz "${quizId || quizNode.name}" should have exactly 2 answer options`,
                    elementId: quizNode.id,
                    category: 'quiz',
                    severity: 'major'
                });
            }
            if (quizType === 'single' && correctAnswers.length > 1) {
                issues.push({
                    type: 'error',
                    message: `Single choice quiz "${quizId || quizNode.name}" has multiple correct answers`,
                    elementId: quizNode.id,
                    category: 'quiz',
                    severity: 'major'
                });
            }
        }
    });
    return issues;
}
function validateMissingAssets() {
    const issues = [];
    const taggedNodes = getAllTaggedNodes();
    // Check image tags
    const imageElements = taggedNodes.filter(node => node.tags.some(tag => tag.type === 'image'));
    imageElements.forEach(imageNode => {
        const node = figma.getNodeById(imageNode.id);
        if (node && 'fills' in node) {
            const fills = node.fills;
            if (Array.isArray(fills) && fills.length > 0) {
                const hasImageFill = fills.some((fill) => fill.type === 'IMAGE');
                if (!hasImageFill) {
                    issues.push({
                        type: 'warning',
                        message: `Element "${imageNode.name}" tagged as [image] but has no image fill`,
                        elementId: imageNode.id,
                        category: 'assets',
                        severity: 'major'
                    });
                }
            }
        }
    });
    return issues;
}
function validateTagConsistency() {
    const issues = [];
    const taggedNodes = getAllTaggedNodes();
    taggedNodes.forEach(node => {
        // Check for conflicting tags
        const tagTypes = node.tags.map(tag => tag.type);
        const duplicateTypes = tagTypes.filter((type, index) => tagTypes.indexOf(type) !== index);
        if (duplicateTypes.length > 0) {
            issues.push({
                type: 'error',
                message: `Element "${node.name}" has duplicate tag types: ${duplicateTypes.join(', ')}`,
                elementId: node.id,
                category: 'tags',
                severity: 'major'
            });
        }
        // Check for invalid tag combinations
        const hasScreenTag = tagTypes.includes('screen');
        const hasAnswerTag = tagTypes.includes('answer');
        if (hasScreenTag && hasAnswerTag) {
            issues.push({
                type: 'warning',
                message: `Element "${node.name}" has both [screen] and [answer] tags - this may cause confusion`,
                elementId: node.id,
                category: 'tags',
                severity: 'minor'
            });
        }
    });
    return issues;
}
function validateAccessibility() {
    const issues = [];
    const taggedNodes = getAllTaggedNodes();
    // Check text elements for accessibility
    const textElements = taggedNodes.filter(node => node.tags.some(tag => tag.type === 'text') && node.nodeType === 'TEXT');
    textElements.forEach(textNode => {
        const node = figma.getNodeById(textNode.id);
        if (node && node.type === 'TEXT') {
            // Check font size
            const fontSize = node.fontSize;
            if (fontSize < 12) {
                issues.push({
                    type: 'warning',
                    message: `Text "${textNode.name}" has font size ${fontSize}px - consider 12px minimum for accessibility`,
                    elementId: textNode.id,
                    category: 'accessibility',
                    severity: 'minor'
                });
            }
            // Check text length
            if (node.characters.length > 200) {
                issues.push({
                    type: 'info',
                    message: `Text "${textNode.name}" is quite long (${node.characters.length} chars) - consider breaking into smaller chunks`,
                    elementId: textNode.id,
                    category: 'accessibility',
                    severity: 'minor'
                });
            }
        }
    });
    return issues;
}
// Legacy validation function (keep for backward compatibility)
function validateFlow() {
    return validateScreenNavigation();
}
async function exportFrameAsImage(frame, format = 'PNG') {
    const settings = format === 'PNG' ? { format: 'PNG' } : { format: 'SVG' };
    const bytes = await frame.exportAsync(settings);
    return bytes;
}
async function exportIndividualAssets(frame) {
    const assets = [];
    function traverse(node) {
        // Check for image fills
        if ('fills' in node && node.fills) {
            const fills = node.fills;
            if (isPaintArray(fills) && fills.length > 0) {
                const hasImageFill = fills.some((fill) => fill.type === 'IMAGE');
                if (hasImageFill) {
                    // Export this node as an individual asset
                    node.exportAsync({ format: 'PNG' }).then(bytes => {
                        assets.push({
                            id: `asset_${node.id}`,
                            data: bytes,
                            format: 'png',
                            type: 'image'
                        });
                    }).catch(error => {
                        console.error(`Failed to export asset ${node.id}:`, error);
                    });
                }
            }
        }
        if ('children' in node) {
            node.children.forEach(traverse);
        }
    }
    traverse(frame);
    return assets;
}
function exportCourse() {
    const screens = getAllScreens();
    const strings = getAllStrings();
    const courseData = {
        course_id: figma.root.name.toLowerCase().replace(/[^a-z0-9]/g, '_'),
        title: figma.root.name,
        language_file: 'strings-en.xml',
        screens: screens.map(s => {
            const layers = getFrameLayers(s.node);
            const feedback = s.data.type === 'quiz' ? extractQuizFeedback(s.node) : undefined;
            return Object.assign(Object.assign({}, s.data), { layers,
                feedback });
        }),
        strings
    };
    return courseData;
}
// Enhanced export using tag system
async function exportCourseWithTags() {
    const taggedNodes = getAllTaggedNodes();
    const screens = [];
    const strings = getAllStrings();
    // Group tagged nodes by screen
    const screenNodes = taggedNodes.filter(node => node.tags.some(tag => tag.type === 'screen'));
    for (const screenNode of screenNodes) {
        const screenTag = screenNode.tags.find(tag => tag.type === 'screen');
        if (!screenTag)
            continue;
        const screenId = screenTag.params.id || generateScreenId(screenNode.name);
        const frameNode = await figma.getNodeByIdAsync(screenNode.id);
        if (frameNode && frameNode.type === 'FRAME') {
            const layers = getTaggedLayersInFrame(frameNode);
            const screenData = {
                id: screenId,
                type: 'content',
                layers
            };
            // Apply additional screen-level tags
            screenNode.tags.forEach(tag => {
                switch (tag.type) {
                    case 'quiz':
                        screenData.type = 'quiz';
                        if (tag.params.type) {
                            screenData.interaction_type = tag.params.type;
                        }
                        break;
                    case 'nav':
                        screenData.next = tag.params.to;
                        break;
                }
            });
            screens.push(screenData);
        }
    }
    return {
        course_id: figma.root.name.toLowerCase().replace(/[^a-z0-9]/g, '_'),
        title: figma.root.name,
        language_file: 'strings-en.xml',
        screens,
        strings
    };
}
function getTaggedLayersInFrame(frame) {
    const layers = [];
    function traverseLayers(node, depth = 0) {
        if (depth > 0) { // Skip the frame itself
            const tags = getNodeTags(node);
            if (tags.length > 0) {
                const layer = getLayerContentFromTags(node, tags);
                if (layer) {
                    layers.push(layer);
                }
            }
            else {
                // Fallback to original layer extraction
                layers.push(getLayerContent(node));
            }
        }
        if ('children' in node) {
            node.children.forEach(child => traverseLayers(child, depth + 1));
        }
    }
    traverseLayers(frame);
    return layers;
}
function getLayerContentFromTags(node, tags) {
    const baseLayer = {
        id: node.id,
        name: node.name,
        type: getLayerType(node),
        style: extractStyles(node)
    };
    // Apply tag-based modifications
    tags.forEach(tag => {
        switch (tag.type) {
            case 'text':
                baseLayer.type = 'text';
                if (node.type === 'TEXT') {
                    const textNode = node;
                    const stringKey = tag.params.id || generateStringKey(textNode.characters, 'text');
                    addToStrings(stringKey, textNode.characters);
                    baseLayer.content = `t:${stringKey}`;
                }
                break;
            case 'image':
                baseLayer.type = 'image';
                baseLayer.content = {
                    src: tag.params.id || `asset_${node.id}`,
                    alt: node.name
                };
                break;
            case 'button':
                baseLayer.type = 'button';
                break;
            case 'nav':
                if (!baseLayer.interaction)
                    baseLayer.interaction = {};
                baseLayer.interaction.onClick = {
                    action: 'gotoScreen',
                    target: tag.params.to
                };
                break;
            case 'animation':
                if (!baseLayer.animation)
                    baseLayer.animation = {};
                const animationType = tag.params.trigger || 'fade-in';
                const delay = parseInt(tag.params.delay || '0');
                baseLayer.animation.onLoad = {
                    type: animationType,
                    duration: 500,
                    delay: delay
                };
                break;
            case 'quiz':
                // Mark as quiz element
                baseLayer.metadata = Object.assign(Object.assign({}, baseLayer.metadata), { quizType: tag.params.type });
                break;
            case 'answer':
                // Mark as answer option
                baseLayer.metadata = Object.assign(Object.assign({}, baseLayer.metadata), { answerType: tag.params.value || 'option' });
                break;
        }
    });
    return baseLayer;
}
// UI Message handlers
figma.ui.onmessage = async (msg) => {
    console.log('🔥 RECEIVED MESSAGE:', msg.type, msg);
    switch (msg.type) {
        case 'get-selection':
            sendCurrentSelection();
            break;
        case 'apply-tag':
            try {
                console.log('🔥 Received apply-tag request:', msg.nodeId, msg.tagSyntax);
                const node = await figma.getNodeByIdAsync(msg.nodeId);
                console.log('🔍 Node lookup result:', node ? { id: node.id, type: node.type, hasName: 'name' in node } : 'null');
                if (node && 'name' in node) {
                    console.log('✅ Found node:', node.name, node.type);
                    try {
                        console.log('🚀 About to call applyTagToNode...');
                        applyTagToNode(node, msg.tagSyntax);
                        console.log('🎉 applyTagToNode completed successfully');
                        sendCurrentSelection(); // Refresh UI
                        console.log('✅ Tag applied successfully');
                    }
                    catch (applyError) {
                        console.error('💥 Error in applyTagToNode:', applyError);
                        console.error('💥 Error details:', {
                            message: applyError instanceof Error ? applyError.message : 'Unknown error',
                            stack: applyError instanceof Error ? applyError.stack : 'No stack trace',
                            nodeId: msg.nodeId,
                            tagSyntax: msg.tagSyntax,
                            nodeName: node.name,
                            nodeType: node.type
                        });
                        throw applyError;
                    }
                }
                else {
                    console.warn('❌ Node not found or has no name property:', node);
                }
            }
            catch (error) {
                console.error('Error applying tag:', error);
                // Send error back to UI
                figma.ui.postMessage({
                    type: 'tag-error',
                    data: { error: error instanceof Error ? error.message : 'Unknown error applying tag' }
                });
            }
            break;
        case 'remove-tag':
            try {
                const node = await figma.getNodeByIdAsync(msg.nodeId);
                if (node && 'name' in node) {
                    removeTagFromNode(node, msg.tagSyntax);
                    sendCurrentSelection(); // Refresh UI
                }
            }
            catch (error) {
                console.error('Error removing tag:', error);
            }
            break;
        case 'run-validation':
            try {
                const validationResults = validateCourseStructure();
                figma.ui.postMessage({
                    type: 'validation-results',
                    data: { results: validationResults }
                });
            }
            catch (error) {
                figma.ui.postMessage({
                    type: 'validation-results',
                    data: { results: [{ type: 'error', message: 'Validation failed: ' + (error instanceof Error ? error.message : 'Unknown error') }] }
                });
            }
            break;
        case 'preview-course':
        case 'preview-strings':
        case 'preview-full':
            // Preview functionality - for now just show success
            try {
                figma.ui.postMessage({ type: 'export-complete' });
            }
            catch (error) {
                figma.ui.postMessage({
                    type: 'export-error',
                    data: { error: error instanceof Error ? error.message : 'Unknown error' }
                });
            }
            break;
        case 'mark-screen':
            const selectedFrame = figma.currentPage.selection[0];
            if (selectedFrame && selectedFrame.type === 'FRAME') {
                const screenData = Object.assign({ id: msg.data.id || generateScreenId(selectedFrame.name), type: msg.data.type }, msg.data);
                setScreenData(selectedFrame, screenData);
                figma.ui.postMessage({ type: 'screen-marked', success: true });
            }
            else {
                figma.ui.postMessage({ type: 'screen-marked', success: false });
            }
            break;
        case 'get-frame-layers':
            const targetFrame = figma.getNodeById(msg.frameId);
            if (targetFrame && targetFrame.type === 'FRAME') {
                const layers = getFrameLayers(targetFrame);
                figma.ui.postMessage({
                    type: 'frame-layers-data',
                    frameId: msg.frameId,
                    layers: layers
                });
            }
            break;
        case 'update-layer-animation':
            const layerNode = figma.getNodeById(msg.layerId);
            if (layerNode) {
                setLayerAnimation(layerNode, msg.animation);
                figma.ui.postMessage({ type: 'layer-animation-updated', success: true });
            }
            break;
        case 'update-layer-interaction':
            const interactionNode = figma.getNodeById(msg.layerId);
            if (interactionNode) {
                setLayerInteraction(interactionNode, msg.interaction);
                figma.ui.postMessage({ type: 'layer-interaction-updated', success: true });
            }
            break;
        case 'delete-screen':
            const frameToDelete = figma.getNodeById(msg.frameId);
            if (frameToDelete && frameToDelete.type === 'FRAME') {
                // Remove plugin data
                frameToDelete.setPluginData(PLUGIN_DATA_KEY, '');
                figma.ui.postMessage({ type: 'screen-deleted', success: true, frameId: msg.frameId });
            }
            else {
                figma.ui.postMessage({ type: 'screen-deleted', success: false, frameId: msg.frameId });
            }
            break;
        case 'get-all-screens':
            const allScreens = getAllScreens();
            figma.ui.postMessage({
                type: 'all-screens-data',
                screens: allScreens.map(s => ({
                    frameId: s.node.id,
                    frameName: s.node.name,
                    data: s.data
                }))
            });
            break;
        case 'update-screen':
            const screenToUpdate = figma.getNodeById(msg.frameId);
            if (screenToUpdate && screenToUpdate.type === 'FRAME') {
                setScreenData(screenToUpdate, msg.data);
                figma.ui.postMessage({ type: 'screen-updated', success: true });
            }
            break;
        case 'validate-flow':
            const legacyIssues = validateFlow();
            figma.ui.postMessage({
                type: 'validation-result',
                issues: legacyIssues
            });
            break;
        case 'validate-course-structure':
            const allIssues = validateCourseStructure();
            figma.ui.postMessage({
                type: 'validation-result',
                issues: allIssues,
                comprehensive: true
            });
            break;
        case 'export-course':
            try {
                console.log('🚀 Starting course export...');
                // Use enhanced tag-based export if tags are available
                const taggedNodes = getAllTaggedNodes();
                console.log('📊 Found tagged nodes:', taggedNodes.length);
                const courseData = taggedNodes.length > 0 ? await exportCourseWithTags() : exportCourse();
                console.log('📋 Generated course data:', courseData);
                const screens = getAllScreens();
                console.log('🖼️ Found screens:', screens.length);
                // Export frame images and individual assets
                const assets = [];
                // Export full frame screenshots
                for (const screen of screens) {
                    try {
                        console.log(`📸 Exporting frame: ${screen.data.id}`);
                        const imageData = await exportFrameAsImage(screen.node, 'PNG');
                        assets.push({
                            id: screen.data.id,
                            data: imageData,
                            format: 'png',
                            type: 'frame'
                        });
                        console.log(`✅ Exported frame: ${screen.data.id}`);
                    }
                    catch (error) {
                        console.error(`❌ Failed to export frame ${screen.data.id}:`, error);
                    }
                    // Export individual assets within the frame
                    try {
                        console.log(`🔍 Exporting individual assets for: ${screen.data.id}`);
                        const individualAssets = await exportIndividualAssets(screen.node);
                        assets.push(...individualAssets);
                        console.log(`✅ Exported ${individualAssets.length} individual assets for: ${screen.data.id}`);
                    }
                    catch (error) {
                        console.error(`❌ Failed to export individual assets for frame ${screen.data.id}:`, error);
                    }
                }
                // Generate strings XML
                console.log('📝 Generating strings XML...');
                const strings = getAllStrings();
                const stringsXml = generateStringsXML(strings);
                console.log('✅ Generated strings XML');
                console.log('🎉 Export completed successfully!');
                // Send the export data
                const exportMessage = {
                    type: 'export-complete',
                    courseData: courseData,
                    assets: assets,
                    stringsXml: stringsXml
                };
                console.log('📤 Sending export message with data:');
                console.log('📊 Course data:', courseData);
                console.log('📦 Assets count:', (assets === null || assets === void 0 ? void 0 : assets.length) || 0);
                console.log('📝 Strings XML length:', (stringsXml === null || stringsXml === void 0 ? void 0 : stringsXml.length) || 0);
                figma.ui.postMessage(exportMessage);
            }
            catch (error) {
                console.error('💥 Export failed:', error);
                console.error('💥 Error details:', {
                    name: error instanceof Error ? error.name : 'Unknown',
                    message: error instanceof Error ? error.message : 'Unknown export error',
                    stack: error instanceof Error ? error.stack : 'No stack trace'
                });
                figma.ui.postMessage({
                    type: 'export-error',
                    data: { error: error instanceof Error ? error.message : 'Unknown export error' }
                });
            }
            break;
        case 'focus-frame':
            const frameToFocus = figma.getNodeById(msg.frameId);
            if (frameToFocus && frameToFocus.type === 'FRAME') {
                figma.currentPage.selection = [frameToFocus];
                figma.viewport.scrollAndZoomIntoView([frameToFocus]);
            }
            break;
        case 'start-element-selection':
            // Enable element selection mode and preserve current frame context
            isTextSelectionActive = true;
            figma.ui.postMessage({
                type: 'element-selection-started',
                mode: msg.selectionType,
                preservedFrame: preservedFrame,
                preservedScreenData: preservedScreenData
            });
            break;
        case 'get-selected-elements':
            // Get currently selected elements (text nodes only for quiz)
            const selectedElements = figma.currentPage.selection
                .filter(node => node.type === 'TEXT')
                .map(node => ({
                id: node.id,
                name: node.name,
                text: node.characters,
                type: 'text'
            }));
            figma.ui.postMessage({
                type: 'selected-elements-data',
                elements: selectedElements,
                selectionType: msg.selectionType,
                preservedFrame: preservedFrame,
                preservedScreenData: preservedScreenData
            });
            break;
        case 'end-element-selection':
            // End element selection mode and restore frame context
            isTextSelectionActive = false;
            if (preservedFrame) {
                // Restore the frame context in UI
                figma.ui.postMessage({
                    type: 'selection-data',
                    frame: preservedFrame,
                    data: preservedScreenData
                });
            }
            break;
        case 'add-tag-to-element':
            const elementToTag = figma.getNodeById(msg.elementId);
            if (elementToTag) {
                try {
                    addTagToNode(elementToTag, msg.tag);
                    figma.ui.postMessage({
                        type: 'tag-added',
                        success: true,
                        elementId: msg.elementId
                    });
                }
                catch (error) {
                    figma.ui.postMessage({
                        type: 'tag-added',
                        success: false,
                        error: error instanceof Error ? error.message : 'Unknown error'
                    });
                }
            }
            else {
                figma.ui.postMessage({
                    type: 'tag-added',
                    success: false,
                    error: 'Element not found'
                });
            }
            break;
        case 'remove-tag-from-element':
            const elementToUntag = figma.getNodeById(msg.elementId);
            if (elementToUntag) {
                try {
                    removeTagFromNode(elementToUntag, msg.tagType);
                    figma.ui.postMessage({
                        type: 'tag-removed',
                        success: true,
                        elementId: msg.elementId
                    });
                }
                catch (error) {
                    figma.ui.postMessage({
                        type: 'tag-removed',
                        success: false,
                        error: error instanceof Error ? error.message : 'Unknown error'
                    });
                }
            }
            else {
                figma.ui.postMessage({
                    type: 'tag-removed',
                    success: false,
                    error: 'Element not found'
                });
            }
            break;
        case 'get-element-tags':
            const elementForTags = figma.getNodeById(msg.elementId);
            if (elementForTags) {
                const tags = getNodeTags(elementForTags);
                figma.ui.postMessage({
                    type: 'element-tags-data',
                    elementId: msg.elementId,
                    tags: tags
                });
            }
            break;
        case 'get-all-tagged-elements':
            const allTagged = getAllTaggedNodes();
            figma.ui.postMessage({
                type: 'all-tagged-elements-data',
                elements: allTagged
            });
            break;
        case 'focus-element':
            const elementToFocus = figma.getNodeById(msg.elementId);
            if (elementToFocus) {
                figma.currentPage.selection = [elementToFocus];
                figma.viewport.scrollAndZoomIntoView([elementToFocus]);
                // Send element data to UI for tag management
                const elementTags = getNodeTags(elementToFocus);
                figma.ui.postMessage({
                    type: 'element-selection-data',
                    element: {
                        id: elementToFocus.id,
                        name: elementToFocus.name,
                        type: elementToFocus.type,
                        tags: elementTags
                    }
                });
            }
            break;
    }
};
function generateStringsXML(strings) {
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<strings>\n';
    for (const [key, value] of Object.entries(strings)) {
        const escapedValue = value
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
        xml += `  <string key="${key}">${escapedValue}</string>\n`;
    }
    xml += '</strings>';
    return xml;
}
// Test tag parsing on plugin startup
console.log('🧪 Testing tag parsing:');
console.log('  [screen]:', parseTagSyntax('[screen]'));
console.log('  [nav=next]:', parseTagSyntax('[nav=next]'));
console.log('  [auto-scroll]:', parseTagSyntax('[auto-scroll]'));
// Initialize plugin
figma.showUI(__html__, { width: 400, height: 830 });
// Track text selection mode state
let isTextSelectionActive = false;
let preservedFrame = null;
let preservedScreenData = null;
// Listen for selection changes to automatically update UI
figma.on('selectionchange', () => {
    // Send selection update for the new UI
    sendCurrentSelection();
    // Don't update selection context if we're in text selection mode
    if (isTextSelectionActive) {
        return;
    }
    const selection = figma.currentPage.selection;
    // Handle single element selection for tag management
    if (selection.length === 1) {
        const selectedNode = selection[0];
        if (selectedNode.type === 'FRAME') {
            const frame = selectedNode;
            const data = getScreenData(frame);
            // Store current frame context
            preservedFrame = {
                id: frame.id,
                name: frame.name,
                width: frame.width,
                height: frame.height
            };
            preservedScreenData = data;
            figma.ui.postMessage({
                type: 'selection-data',
                frame: preservedFrame,
                data: data
            });
        }
        // Send element data for tag management (works for any node type)
        const elementTags = getNodeTags(selectedNode);
        figma.ui.postMessage({
            type: 'element-selection-data',
            element: {
                id: selectedNode.id,
                name: selectedNode.name,
                type: selectedNode.type,
                tags: elementTags
            }
        });
    }
    else {
        // Clear preserved context when no single selection
        preservedFrame = null;
        preservedScreenData = null;
        // Clear element selection for tag management
        figma.ui.postMessage({
            type: 'element-selection-data',
            element: null
        });
        // If no frame is selected, send existing screens so UI can show them
        const allScreens = getAllScreens();
        figma.ui.postMessage({
            type: 'selection-data',
            frame: null,
            data: null,
            hasExistingScreens: allScreens.length > 0
        });
    }
});
