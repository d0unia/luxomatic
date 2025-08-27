# Scormific - SCORM Designer for Figma

A comprehensive Figma plugin that enables designers to build interactive learning modules directly in Figma, complete with quizzes, navigation flows, and SCORM-ready exports.

## Features

### 🔖 Screen Marking
- Mark Figma frames as learning screens (content, quiz, or results)
- Auto-generate screen IDs from frame names
- Assign metadata for SCORM tracking

### 🧭 Navigation Setup
- Define screen-to-screen navigation flows
- Create linear or branching learning paths
- Visual flow validation and error detection

### ❓ Quiz Authoring
- Create interactive quizzes with multiple question types
- Support for single choice, multiple choice, true/false, and click-based interactions
- Define correct answers and scoring systems

### 🧠 Learning Logic
- SCORM-compliant tracking triggers
- Bookmarking and progress tracking
- Completion thresholds and scoring

### 📤 Export System
- Generate structured JSON for SCORM wrapping
- Export frame images as PNG assets
- Create multilingual string files (XML)
- One-click export with validation

### 💡 Bonus Features
- Real-time flow validation
- Preview mode for testing navigation
- Multilingual support via external XML files
- Layer tagging for interactions
- Auto-ID generation from frame names

## Installation

1. Open Figma
2. Go to Plugins → Development → Import plugin from manifest
3. Select the `manifest.json` file from this project
4. The plugin will appear in your plugins list

## Usage

### Getting Started

1. **Create Learning Screens**: Select frames in your Figma document and mark them as learning screens
2. **Set Screen Types**: Choose from content, quiz, or results screen types
3. **Define Navigation**: Set up the flow between screens
4. **Add Quizzes**: Create interactive questions with answers and scoring
5. **Validate Flow**: Check for navigation issues and dead ends
6. **Preview**: Test your learning module within the plugin
7. **Export**: Generate SCORM-ready files for deployment

### Screen Types

- **Content**: Instructional or informational screens
- **Quiz**: Interactive questions with scoring logic
- **Results**: Progress, score, or completion displays

### Quiz Configuration

- Question prompts and answer options
- Multiple interaction types (single choice, multiple choice, true/false, click-based)
- Correct answer marking and scoring
- SCORM completion triggers

### Export Output

The plugin generates:
- **JSON file**: Complete course structure and metadata
- **PNG images**: Exported frame assets
- **XML strings**: Multilingual text content
- **Validation report**: Flow issues and recommendations

## Technical Details

### Data Structure

```typescript
interface ScreenData {
  id: string;
  type: 'content' | 'quiz' | 'results';
  next?: string;
  bookmark_id?: string;
  lesson_status_trigger?: 'completed' | 'passed' | 'failed';
  score_contribution?: number;
  completion_threshold?: number;
  question?: string;
  answers?: string[];
  correct?: number[];
  score?: number;
  interaction_type?: 'single' | 'multiple' | 'true-false' | 'click-based';
}
```

### SCORM Compliance

The plugin generates SCORM-compliant metadata including:
- Lesson status tracking
- Score reporting
- Bookmark functionality
- Completion thresholds
- Progress tracking

## Development

### Building

```bash
npm install
npm run build
```

### Watching for Changes

```bash
npm run watch
```

### File Structure

- `code.ts` - Main plugin logic
- `ui.html` - Plugin interface
- `manifest.json` - Plugin configuration
- `tsconfig.json` - TypeScript configuration

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and feature requests, please use the GitHub issue tracker.