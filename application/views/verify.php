
    <section class="probootstrap-xs-hero probootstrap-hero-colored">
      <div class="container">
        <div class="row">
          <div class="col-md-8 text-left probootstrap-hero-text probootstrap-animate" data-animate-effect="fadeIn">
            <h1>Please Verify your Account </h1>
          </div>
        </div>
      </div>
    </section>

    <section class="probootstrap-section probootstrap-bg-white probootstrap-zindex-above-showcase">
      <div class="container"> 
        <!-- END row -->
        <div class="row probootstrap-gutter60">
          <div class="col-md-6 col-md-offset-3 col-xs-12">

          <div class="space-6"></div>
          <h3>
            Enter details to Verify your Account
          </h3>

            <?php echo validation_errors('<div class="alert alert-danger">','</div>'); ?>
            <?php if(!empty($this->session->flashdata('error'))): ?>
            <div class="alert alert-danger"> <?php echo $this->session->flashdata('error'); ?> </div>
            <?php endif; ?>
            <?php if(!empty($this->session->flashdata('msg'))): ?>
            <div class="alert alert-success"> <?php echo $this->session->flashdata('msg'); ?> </div>
             <?php endif; ?>
             <?php echo form_open('verify'); ?>
            <fieldset>
              <label class="block clearfix text-center">
                  <input type="text" class="form-control form-control-lg" id="code" name="code" placeholder="Enter Verification Code" value="" />
              </label>
              <div class="clearfix ">
                <button class="btn btn-lg btn-primary " type="submit">
                  <i class="ace-icon fa fa-lightbulb-o"></i>
                  <span class="bigger-110">Verify</span>
                </button>
              </div>
            </fieldset>
                <p class="alert alert-info" style="margin: 5px; "> Did not see the verification email? Check your JUNK/SPAM folder if you did not see it in your inbox. Sometimes it takes between 30 - 60 Minutes for the email to be delivered. </p>
            <?php echo form_close();?>
            <?php echo form_open('resend'); ?>

          <fieldset>
          <p class="alert"> If it has been more than 60 Minutes and you are yet to see your verification email, please click on resend email below</p>  
                <button class="btn btn-primary " type="submit">
                  <i class="icon-share"></i>
                 Resend Email
                </button>

            </fieldset>
            <?php echo form_close();?>



          
        </div>
      </div>
    </section>

