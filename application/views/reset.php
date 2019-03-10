    <section class="probootstrap-xs-hero probootstrap-hero-colored">
      <div class="container">
        <div class="row">
          <div class="col-md-8 text-left probootstrap-hero-text probootstrap-animate" data-animate-effect="fadeIn">
            <h1>Reset Password</h1>
            <p>  Enter details to reset your password </p>
          </div>
        </div>
      </div>
    </section>
    <section class="probootstrap-section probootstrap-bg-white">
      <div class="container">
        <div class="row">
          <div class="col-md-5 col-md-offset-4 probootstrap-animate" data-animate-effect="fadeIn">
<!--             <h2>Drop us a line</h2> -->
            <?php echo validation_errors('<div class="alert alert-danger">','</div>'); ?>
            <?php if(!empty($this->session->flashdata('error'))): ?>
              <div class="alert alert-danger"> <?php echo $this->session->flashdata('error'); ?> </div>
            <?php endif; ?>
            <?php if(!empty($this->session->flashdata('msg'))): ?>
              <div class="alert alert-success"> <?php echo $this->session->flashdata('msg'); ?> </div>
            <?php endif; ?>
            <?php echo form_open('reset'); ?>
              <div class="form-group">
                <label for="name">Enter Reset Code Sent to Your Email</label>
                <input type="text" placeholder="Reset Code" class="form-control" id="code" name="code">
              </div>
              <div class="form-group">
                <label for="email">New Password</label>
                <input type="password" class="form-control" id="password" name="password">
              </div>
              <div class="form-group">
                <label for="subject">Confirm Password</label>
                <input type="password" class="form-control" id="c_password" name="c_password">
              </div>
              <div class="form-group">
                <input type="submit" class="btn btn-primary btn-lg" id="submit" name="submit" value="Submit">
              </div>
            <?php echo form_close();?>
          </div>
        </div>
      </div>
    </section>
  