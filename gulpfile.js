var
  gulp = require('gulp'),
  $ = require('gulp-load-plugins')(),
  sass = require('gulp-sass')(require('sass')),
  cssnano = require('cssnano'),
  fancyLog = require('fancy-log'),
  colors = require('ansi-colors'),
  path = require('path'),
  Transform = require('stream').Transform,
  picomatch = require('picomatch')
  ;

var paths = {
  scripts: 'src/',
};

var source = {
  scripts: [
    // modules
    paths.scripts + '**/*.module.js',
    paths.scripts + '**/*.js'
  ],
  styles: paths.scripts + '**/*.scss',
  templates: paths.scripts + '**/*.pug',
};

var build = {
  dir: './build',
  src: {
    js: 'src.min.js',
  },
  dist: {
    js: 'dist.min.js',
    dir: './dist',
  }
};

var pugOptions = {
  basedir: './',
};

gulp.task('scripts', function () {
  return gulp
    .src(source.scripts)
    .pipe(keepGlobOrder(source.scripts))
    .pipe($.concat(build.src.js))
    .pipe($.ngAnnotatePatched())
    .on('error', handleError)
    .pipe($.uglify({
      module: false,
      output: {comments: 'some'}
    }))
    .on('error', handleError)
    .pipe(gulp.dest(build.dir))
    ;
});

gulp.task('styles', function () {
  log('Building application styles..');

  return gulp
    .src(source.styles)
    .pipe(sass({quietDeps: true}))
    .on('error', handleError)
    .pipe($.postcss([cssnano()]))
    .pipe(gulp.dest(build.dist.dir))
    ;
});

gulp.task('templates', function () {
  return gulp
    .src(source.templates)
    .pipe($.pug(pugOptions))
    .on('error', handleError)
    .pipe(gulp.dest(build.dist.dir))
    ;
});

gulp.task('merge', function () {
  return gulp
    .src(build.dir + '/' + build.src.js)
    .pipe($.concat(build.dist.js))
    .pipe(gulp.dest('./'))
    ;
});

gulp.task('default', gulp.series([
  'scripts',
  'styles',
  'templates',
  'merge',
]));

function handleError(err) {
  log(err.toString());
  this.emit('end');
}

// log to console using
function log(msg) {
  fancyLog(colors.blue(msg));
}

/**
 * gulp 5 no longer emits files in the order of the globs passed to gulp.src
 * (gulp 4 did). The bundle relies on that order (*.module.js before the files
 * that use those modules, vendor before app), so re-sort the stream by the
 * first glob each file matches; within a glob, shallow files first, then by
 * path, so builds are reproducible.
 */
function keepGlobOrder(globs) {
  var matchers = globs
    .filter(function (glob) { return glob[0] !== '!'; })
    .map(function (glob) { return picomatch(glob.replace(/^\.\//, ''), {dot: true}); });
  var files = [];

  return new Transform({
    objectMode: true,
    transform: function (file, enc, done) {
      files.push(file);
      done();
    },
    flush: function (done) {
      var stream = this;
      files
        .map(function (file) {
          var relative = path.relative(file.cwd, file.path).split(path.sep).join('/');
          var rank = matchers.findIndex(function (match) { return match(relative); });

          return {
            file: file,
            rank: rank < 0 ? matchers.length : rank,
            depth: relative.split('/').length,
            relative: relative,
          };
        })
        .sort(function (a, b) {
          return a.rank - b.rank || a.depth - b.depth ||
            (a.relative < b.relative ? -1 : a.relative > b.relative ? 1 : 0);
        })
        .forEach(function (item) { stream.push(item.file); });
      done();
    },
  });
}
